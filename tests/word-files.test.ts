import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createSourceCheck } from "../lib/analysis/source-check.ts";
import { readDocument } from "../lib/document-reader.ts";
import { readFixture } from "./support/fixtures.ts";
import { NUMBERING, listItem, makeDocx, p, r, splitIntoRuns, table } from "./support/make-docx.ts";

const contract = readFixture("adhesion-contract");
const planted = contract.planted.flatMap((risk) => risk.sentences);

const read = (parts: Parameters<typeof makeDocx>[0] | string, extra?: Parameters<typeof makeDocx>[1]) =>
  readDocument(new Blob([makeDocx(typeof parts === "string" ? { body: parts } : parts, extra)]), "contract.docx");

async function opened(...parts: Parameters<typeof read>) {
  const result = await read(...parts);
  assert.ok(result.ok, JSON.stringify(result));
  return result;
}

describe("a Word file's text", () => {
  const plain = contract.text.trimEnd().split("\n").map((line) => p(line)).join("");

  for (const [name, body] of [["whole paragraphs", plain], ["runs cut mid-word, as Word does", splitIntoRuns(contract.text)]] as const) {
    test(`is every paragraph, unchanged and in order: ${name}`, async () => {
      const { text, notes } = await opened(body);
      assert.deepEqual(text.split("\n\n").filter(Boolean), contract.text.split("\n").filter(Boolean));
      assert.deepEqual(notes, []);
    });

    test(`holds every planted sentence, and no piece of one passes: ${name}`, async () => {
      const { text } = await opened(body);
      const findSentence = createSourceCheck(text);
      for (const sentence of planted) {
        assert.equal(findSentence(sentence)?.text, sentence);
        const words = sentence.split(" ");
        for (let cut = 1; cut < words.length; cut++) {
          assert.equal(findSentence(words.slice(cut).join(" ")), null);
          assert.equal(findSentence(words.slice(0, cut).join(" ")), null);
        }
      }
    });
  }

  test("keeps curly quotes, odd spaces, tabs and marks as they are", async () => {
    const line = "The “Fee” is £500 – not more,  ever & <always>.";
    assert.equal((await opened(p(line))).text, `${line}\n\n`);
    assert.equal((await opened(p(`${r("Fee:")}<w:r><w:tab/></w:r>${r("£500, non")}<w:r><w:noBreakHyphen/></w:r>${r("refundable")}`))).text, "Fee:\t£500, non‑refundable\n\n");
  });

  test("ends a line where the writer did inside a paragraph", async () => {
    const body = p(`${r("Payment")}<w:r><w:br/></w:r>${r("The Client will pay.")}<w:r><w:cr/></w:r>${r("The Client may cancel.")}`);
    const { text } = await opened(body);
    assert.equal(text, "Payment\nThe Client will pay.\nThe Client may cancel.\n\n");
    assert.ok(createSourceCheck(text)("The Client may cancel."));
  });

  test("keeps table cells apart", async () => {
    const { text } = await opened(table([["Milestone", "Payment"], ["First draft", "The Client pays half the Fee"], ["Final files", "The Client pays the rest"]]));
    assert.deepEqual(text.split("\n\n").filter(Boolean), ["Milestone", "Payment", "First draft", "The Client pays half the Fee", "Final files", "The Client pays the rest"]);
    const findSentence = createSourceCheck(text);
    assert.ok(findSentence("The Client pays half the Fee"));
    assert.equal(findSentence("First draft The Client pays"), null);
  });

  test("includes fields that Word fills in, such as a cross-reference", async () => {
    const { text } = await opened(p(`${r("See clause ")}<w:fldSimple w:instr=" REF _Ref1 \\r ">${r("7.2")}</w:fldSimple>${r(" for the fee.")}`));
    assert.equal(text, "See clause 7.2 for the fee.\n\n");
  });

  test("shows a ticked box as ticked and an empty one as empty", async () => {
    const box = (mark: string, checked: number) => `<w:sdt><w:sdtPr><w14:checkbox><w14:checked w14:val="${checked}"/></w14:checkbox></w:sdtPr><w:sdtContent>${r(mark)}</w:sdtContent></w:sdt>`;
    const old = (checked: number) => `<w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:checkBox><w:default w:val="${checked}"/></w:checkBox></w:ffData></w:fldChar></w:r><w:r><w:instrText> FORMCHECKBOX </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
    const { text } = await opened(p(box("☒", 1) + r(" Fixed fee")) + p(box("☐", 0) + r(" Hourly")) + p(old(1) + r(" Yes")) + p(old(0) + r(" No")));
    assert.equal(text, "☒ Fixed fee\n\n☐ Hourly\n\n☒ Yes\n\n☐ No\n\n");
  });
});

describe("list numbers that Word adds by itself", () => {
  const body = p("The Freelancer must not:") + listItem("reuse the code.", 1) + listItem("work for rivals of the Client.", 1) + p("The Client will pay.");

  test("become a bullet, and the person is told", async () => {
    const { text, notes } = await opened({ body, numbering: NUMBERING });
    assert.equal(text, "The Freelancer must not:\n\n• reuse the code.\n\n• work for rivals of the Client.\n\nThe Client will pay.\n\n");
    assert.deepEqual(notes, ["automatic-numbers"]);
  });

  test("so a piece of a list can't pass as a sentence saying the opposite", async () => {
    const findSentence = createSourceCheck((await opened({ body, numbering: NUMBERING })).text);
    assert.equal(findSentence("work for rivals of the Client."), null);
    assert.ok(findSentence("The Client will pay."));
  });

  test("bullets stay bullets, with nothing to tell", async () => {
    const { text, notes } = await opened({ body: listItem("Two rounds of changes", 2), numbering: NUMBERING });
    assert.equal(text, "• Two rounds of changes\n\n");
    assert.deepEqual(notes, []);
  });

  test("are noticed when they come from a paragraph's style", async () => {
    const styles = `<w:style w:type="paragraph" w:styleId="Clause"><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style><w:style w:type="paragraph" w:styleId="SubClause"><w:basedOn w:val="Clause"/></w:style>`;
    const { text, notes } = await opened({ body: p("The Client will pay.", `<w:pStyle w:val="SubClause"/>`), numbering: NUMBERING, styles });
    assert.equal(text, "• The Client will pay.\n\n");
    assert.deepEqual(notes, ["automatic-numbers"]);

    const takenOff = `<w:pStyle w:val="Clause"/><w:numPr><w:numId w:val="0"/></w:numPr>`;
    const unnumbered = await opened({ body: p("Schedule", takenOff), numbering: NUMBERING, styles });
    assert.equal(unnumbered.text, "Schedule\n\n");
    assert.deepEqual(unnumbered.notes, []);
  });
});

describe("tracked changes are read as accepted, and the person is told", () => {
  const ins = (content: string) => `<w:ins w:id="1" w:author="A">${content}</w:ins>`;
  const del = (text: string) => `<w:del w:id="2" w:author="A"><w:r><w:delText xml:space="preserve">${text}</w:delText></w:r></w:del>`;

  test("deleted words are out and added words are in", async () => {
    const { text, notes } = await opened(p(`${r("The Client will pay within ")}${del("30")}${ins(r("90"))}${r(" days.")}`));
    assert.equal(text, "The Client will pay within 90 days.\n\n");
    assert.deepEqual(notes, ["tracked-changes"]);
  });

  test("a moved sentence appears once, where it was moved to", async () => {
    const { text, notes } = await opened(p(`<w:moveFrom w:id="3">${r("The Client may cancel.")}</w:moveFrom>`) + p("The Client will pay.") + p(`<w:moveTo w:id="4">${r("The Client may cancel.")}</w:moveTo>`));
    assert.equal(text, "The Client will pay.\n\nThe Client may cancel.\n\n");
    assert.deepEqual(notes, ["tracked-changes"]);
  });

  test("two paragraphs joined by a deleted line end are one", async () => {
    const { text } = await opened(`<w:p><w:pPr><w:rPr><w:del w:id="5"/></w:rPr></w:pPr>${r("The Client will pay ")}</w:p>${p("within 30 days.")}`);
    assert.equal(text, "The Client will pay within 30 days.\n\n");
  });

  test("a deleted table row is out", async () => {
    const row = (text: string, properties = "") => `<w:tr>${properties}<w:tc>${p(text)}</w:tc></w:tr>`;
    const deleted = `<w:tr><w:trPr><w:del w:id="6"/></w:trPr><w:tc>${p(del("Late fee: 10%"))}</w:tc></w:tr>`;
    const { text, notes } = await opened(`<w:tbl>${row("Deposit: 50%")}${deleted}</w:tbl>`);
    assert.equal(text, "Deposit: 50%\n\n");
    assert.deepEqual(notes, ["tracked-changes"]);
  });
});

describe("words outside the main text are kept, or the person is told", () => {
  test("footnotes go at the end, and only those still pointed to", async () => {
    const footnotes = `<w:footnote w:type="separator" w:id="-1">${p("<w:r><w:separator/></w:r>")}</w:footnote><w:footnote w:id="1">${p(`<w:r><w:footnoteRef/></w:r>${r(" Except for late work.")}`)}</w:footnote><w:footnote w:id="2">${p("Nothing points here.")}</w:footnote>`;
    const { text, notes } = await opened({ body: p(`${r("The Client will pay.")}<w:r><w:footnoteReference w:id="1"/></w:r>`) + p("The end."), footnotes });
    assert.equal(text, "The Client will pay.\n\nThe end.\n\n Except for late work.\n\n");
    assert.deepEqual(notes, ["footnotes"]);
    assert.ok(createSourceCheck(text)("The Client will pay."));
  });

  const inBox = `<w:txbxContent>${p("The Freelancer pays a penalty.")}</w:txbxContent>`;
  const newBox = `<mc:Choice Requires="wps"><w:drawing><wp:anchor><a:graphic><a:graphicData><wps:wsp><wps:txbx>${inBox}</wps:txbx></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice>`;
  const oldBox = `<mc:Fallback><w:pict><v:shape><v:textbox>${inBox}</v:textbox></v:shape></w:pict></mc:Fallback>`;

  test("a text box comes after its paragraph, once", async () => {
    const { text } = await opened(p(`${r("The Client will pay.")}<w:r><mc:AlternateContent>${newBox}${oldBox}</mc:AlternateContent></w:r>`));
    assert.equal(text, "The Client will pay.\n\nThe Freelancer pays a penalty.\n\n");
  });

  test("hidden words are read, with a warning, however they're hidden", async () => {
    const styles = `<w:style w:type="character" w:styleId="Secret"><w:rPr><w:vanish/></w:rPr></w:style>`;
    for (const properties of ["<w:vanish/>", `<w:rStyle w:val="Secret"/>`]) {
      const { text, notes } = await opened({ body: p(`${r("The Client will pay.")}${r(" The Client may cancel.", properties)}`), styles });
      assert.equal(text, "The Client will pay. The Client may cancel.\n\n");
      assert.deepEqual(notes, ["hidden-text"]);
    }
    assert.deepEqual((await opened(p(r("The Client will pay.", `<w:vanish w:val="0"/>`)))).notes, []);
  });

  test("headers and footers with more than a page number are mentioned", async () => {
    const body = p("The Client will pay.");
    assert.deepEqual((await opened({ body, header: p("Subject to our standard terms") })).notes, ["headers"]);
    assert.deepEqual((await opened({ body, footer: p("Page 1 of 3") })).notes, []);
  });

  test("comments are mentioned and left out", async () => {
    const { text, notes } = await opened({ body: p(`${r("The Client will pay.")}<w:r><w:commentReference w:id="0"/></w:r>`), comments: `<w:comment w:id="0">${p("Are you sure?")}</w:comment>` });
    assert.equal(text, "The Client will pay.\n\n");
    assert.deepEqual(notes, ["comments"]);
  });

  const picture = `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="picture"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;

  test("pictures beside text are mentioned", async () => {
    assert.deepEqual((await opened(p("The Client will pay.") + p(picture), { "word/media/picture.png": "" })).notes, ["pictures"]);
  });

  test("a file holding only pictures is turned away as a scan", async () => {
    assert.deepEqual(await read(p(picture), { "word/media/picture.png": "" }), { ok: false, reason: "no-text", pages: [] });
  });

  test("a file with no words at all is turned away", async () => {
    assert.deepEqual(await read(p("") + p(" ")), { ok: false, reason: "no-words" });
  });

  for (const [name, missing] of Object.entries({
    "a text box only newer programs can read": p(`<w:r><mc:AlternateContent>${newBox}</mc:AlternateContent></w:r>`),
    "a formula": p(`<m:oMath><m:r><m:t>Fee = 2x</m:t></m:r></m:oMath>`),
    "another document placed inside": `<w:altChunk r:id="other"/>`,
    "a choice from a drop-down list": p(`<w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:ddList><w:result w:val="1"/><w:listEntry w:val="30 days"/><w:listEntry w:val="90 days"/></w:ddList></w:ffData></w:fldChar></w:r>`),
    "a symbol with no known meaning": p(`<w:r><w:sym w:font="Invented" w:char="F041"/></w:r>`),
    "words in an element nobody has heard of": p(`<w:invented>${r("The Client may cancel.")}</w:invented>`),
  })) {
    test(`${name} can't be read, so the file is turned away`, async () => {
      assert.deepEqual(await read(p("The Client will pay.") + missing), { ok: false, reason: "missing-parts" });
    });
  }
});

describe("a Word file that isn't what it should be is turned away as damaged", () => {
  const body = p("The Client will pay.");
  for (const [name, document] of Object.entries({
    "cut short": `<w:document><w:body><w:p>`,
    "tags closed out of order": `<w:document><w:body></w:document></w:body>`,
    "text of its own defined at the top": `<!DOCTYPE d [<!ENTITY a "pay">]><w:document><w:body/></w:document>`,
  })) {
    test(name, async () => {
      assert.deepEqual(await read(body, { "word/document.xml": document }), { ok: false, reason: "unreadable" });
    });
  }

  test("bytes that aren't text", async () => {
    assert.deepEqual(await read(body, { "word/document.xml": Uint8Array.from([0x3c, 0xff, 0xc0]) }), { ok: false, reason: "unreadable" });
  });
});
