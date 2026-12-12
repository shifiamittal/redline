import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { explainNote, explainRejection } from "../lib/document-messages.ts";
import { readDocument } from "../lib/document-reader.ts";
import type { ReadRejection } from "../lib/document-reader.ts";
import { readFixture } from "./support/fixtures.ts";
import { makeDocx, makeZip, p } from "./support/make-docx.ts";
import { lockDocx, makeOle } from "./support/make-ole.ts";
import { drawLines, drawPicture, layOutPages, makePdf } from "./support/make-pdf.ts";
import { scriptedModel } from "./support/scripted-model.ts";

const contract = readFixture("adhesion-contract");
const planted = contract.planted.flatMap((risk) => risk.sentences);
const pages = layOutPages(contract.text);

const read = (bytes: Uint8Array<ArrayBuffer>, name?: string, type?: string) => readDocument(new Blob([bytes], { type }), name);
const bytesOf = (text: string) => Uint8Array.from(Buffer.from(text, "latin1"));
const FULL_PAGE = drawPicture({ width: 595, height: 842 });

async function readContract() {
  const result = await read(makePdf(pages));
  assert.ok(result.ok);
  return result.text;
}

async function sourcesFor(text: string, quote: string) {
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: [] }, scriptedModel({ flags: [{ quotes: [quote] }] }));
  assert.ok(outcome.ok);
  return outcome.analysis.flags[0]?.sources ?? [];
}

describe("a PDF with real text", () => {
  test("gives every line of every page, unchanged and in order", async () => {
    const lines = pages.flat().filter(Boolean);
    assert.deepEqual((await readContract()).split("\n").filter(Boolean), lines);
  });

  test("the test file breaks planted sentences across lines and across a page", () => {
    const perPage = pages.map((page) => page.join(" "));
    assert.ok(planted.some((sentence) => !perPage.some((page) => page.includes(sentence))), "none crosses a page");
    assert.ok(planted.some((sentence) => !pages.flat().some((line) => line.includes(sentence))), "none crosses a line");
  });

  test("every planted sentence passes the source check against the text read", async () => {
    const text = await readContract();
    for (const sentence of planted) {
      const [source] = await sourcesFor(text, sentence);
      assert.ok(source, sentence);
      assert.equal(source.text, text.slice(source.start, source.end));
      assert.equal(source.text.replace(/\s+/g, " "), sentence);
    }
  });

  test("no piece of a planted sentence passes, even one that starts a line", async () => {
    const text = await readContract();
    for (const sentence of planted) {
      const words = sentence.split(" ");
      for (let cut = 1; cut < words.length; cut++) {
        assert.deepEqual(await sourcesFor(text, words.slice(cut).join(" ")), []);
        assert.deepEqual(await sourcesFor(text, words.slice(0, cut).join(" ")), []);
      }
    }
  });

  test("a blank page is no reason to turn the file away", async () => {
    const result = await read(makePdf([["The Client will pay."], []]));
    assert.ok(result.ok);
  });
});

describe("a file that can't be relied on is turned away", () => {
  test("pages that are only pictures", async () => {
    assert.deepEqual(await read(makePdf(["picture", "picture"])), { ok: false, reason: "no-text", pages: [1, 2] });
  });

  test("one picture page among readable ones, since its terms would go unread", async () => {
    assert.deepEqual(await read(makePdf([["The Client will pay."], "picture"])), { ok: false, reason: "no-text", pages: [2] });
  });

  test("a PDF whose pages are all blank", async () => {
    assert.deepEqual(await read(makePdf([[], []])), { ok: false, reason: "no-words" });
  });

  test("an empty file", async () => {
    assert.deepEqual(await read(new Uint8Array(), "contract.pdf"), { ok: false, reason: "empty" });
  });

  test("a PDF missing its second half", async () => {
    const whole = makePdf(pages);
    assert.deepEqual(await read(whole.slice(0, whole.length / 2)), { ok: false, reason: "unreadable" });
  });

  test("a Word file missing its second half", async () => {
    const whole = makeDocx({ body: p("The Client will pay.") });
    assert.deepEqual(await read(whole.slice(0, whole.length / 2)), { ok: false, reason: "unreadable" });
  });

  test("a PDF locked with a password", async () => {
    assert.deepEqual(await read(makePdf(pages, { passwords: { user: "kestrel", owner: "kestrel" } })), { ok: false, reason: "locked" });
  });

  test("a Word file locked with a password", async () => {
    const locked = lockDocx(makeDocx({ body: p("The Client will pay.") }), "kestrel");
    assert.deepEqual(await read(locked, "contract.docx"), { ok: false, reason: "locked" });
  });

  test("an old Word file, whatever its name ends in", async () => {
    const old = makeOle({ WordDocument: new Uint8Array(5000), "1Table": new Uint8Array(200) });
    for (const name of ["contract.doc", "contract.docx", "contract"]) {
      assert.deepEqual(await read(old, name), { ok: false, reason: "old-word" });
    }
  });

  test("another kind of file", async () => {
    const others = {
      "notes.txt": bytesOf("Just some words."),
      "contract.rtf": bytesOf("{\\rtf1 The Client will pay.}"),
      "contract.doc": bytesOf("{\\rtf1 The Client will pay.}"),
      "fees.xls": makeOle({ Workbook: new Uint8Array(5000) }),
      "fees.docx": makeZip({ "[Content_Types].xml": `<Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>`, "xl/workbook.xml": "<workbook/>" }),
      "contract.odt": makeZip({ mimetype: "application/vnd.oasis.opendocument.text", "content.xml": "<text/>" }),
    };
    for (const [name, bytes] of Object.entries(others)) {
      assert.deepEqual(await read(bytes, name), { ok: false, reason: "unsupported" }, name);
    }
  });

  test("a file named as a PDF or Word file with neither inside", async () => {
    for (const name of ["contract.pdf", "contract.DOCX"]) {
      assert.deepEqual(await read(bytesOf("Just some words."), name), { ok: false, reason: "unreadable" });
    }
  });

  test("a photo", async () => {
    const photos = { png: "\x89PNG\r\n\x1a\n", jpeg: "\xff\xd8\xff\xe0", heic: "\0\0\0\x18ftypheic" };
    for (const [type, start] of Object.entries(photos)) {
      assert.deepEqual(await read(bytesOf(`${start} and more`), `contract.${type}`), { ok: false, reason: "picture-file" }, type);
    }
  });

  test("each with its own message", async () => {
    const reasons = ["scan-with-text", "no-text", "picture-file", "empty", "no-words", "locked", "unreadable", "old-word", "unsupported", "missing-parts", "not-english", "too-long", "too-big"] as const;
    const messages = reasons.map((reason) => explainRejection({ reason, pages: [2, 3] } as ReadRejection));
    assert.equal(new Set(messages).size, reasons.length);
    assert.match(messages[0]!, /^Pages 2 and 3 of that PDF are scans\./);
  });
});

describe("what a file is comes from what's in it", () => {
  const pdf = makePdf([["The Client will pay."]]);
  const word = makeDocx({ body: p("The Client will pay.") });

  test("a PDF or Word file with the wrong name, no name or the wrong type", async () => {
    for (const bytes of [pdf, word]) {
      for (const [name, type] of [["contract.docx", "application/msword"], ["contract.pdf", "application/pdf"], ["contract", ""], ["contract.jpg", "image/jpeg"]]) {
        const result = await read(bytes, name, type);
        assert.ok(result.ok, name);
        assert.equal(result.text.trim(), "The Client will pay.");
      }
    }
  });
});

describe("a locked PDF that opens without a password", () => {
  test("is read, since anyone can open it", async () => {
    const result = await read(makePdf([["The Client will pay."]], { passwords: { user: "", owner: "kestrel" } }));
    assert.ok(result.ok);
    assert.equal(result.text.trim(), "The Client will pay.");
  });
});

describe("a scan with hidden text behind it", () => {
  const guessed = ["The Client wil1 pay the Freelancer within 30 days."];

  test("is turned away, because the hidden text is a guess", async () => {
    for (const hidden of ["unpainted", "see-through"] as const) {
      const scan = { draw: FULL_PAGE + drawLines(guessed, { hidden }) };
      assert.deepEqual(await read(makePdf([scan, scan])), { ok: false, reason: "scan-with-text", pages: [1, 2] });
    }
  });

  test("whichever is drawn first, and with margins around the picture", async () => {
    const draw = drawLines(guessed, { hidden: "unpainted" }) + drawPicture({ width: 500, height: 740, left: 47, bottom: 51 });
    assert.deepEqual(await read(makePdf([{ draw }])), { ok: false, reason: "scan-with-text", pages: [1] });
  });

  test("when the picture is in strips", async () => {
    const strips = Array.from({ length: 12 }, (_, i) => drawPicture({ width: 595, height: 70.5, bottom: i * 70.2 })).join("");
    assert.deepEqual(await read(makePdf([{ draw: strips + drawLines(guessed, { hidden: "unpainted" }) }])), { ok: false, reason: "scan-with-text", pages: [1] });
  });

  test("when a sender's reference is printed over it", async () => {
    const draw = FULL_PAGE + drawLines(guessed, { hidden: "unpainted" }) + drawLines(["Envelope ID: 1F3C-22A0"]);
    assert.deepEqual(await read(makePdf([{ draw }])), { ok: false, reason: "scan-with-text", pages: [1] });
  });

  test("when only one page is a scan", async () => {
    assert.deepEqual(await read(makePdf([["The Client will pay."], { draw: FULL_PAGE + drawLines(guessed, { hidden: "unpainted" }) }])), { ok: false, reason: "scan-with-text", pages: [2] });
  });
});

describe("a PDF with pictures and real text", () => {
  const lines = pages[0]!;

  test("a letterhead is no reason to turn it away, or to warn", async () => {
    const draw = drawPicture({ width: 595, height: 110, bottom: 732 }) + drawLines(lines);
    const result = await read(makePdf([{ draw }]));
    assert.ok(result.ok);
    assert.deepEqual(result.notes, []);
    assert.deepEqual(result.text.split("\n").filter(Boolean), lines.filter(Boolean));
  });

  test("nor is a background picture behind the words", async () => {
    const result = await read(makePdf([{ draw: FULL_PAGE + drawLines(lines) }]));
    assert.ok(result.ok);
    assert.deepEqual(result.notes, []);
  });

  test("a page that is nearly all picture is read, with a warning about the words in it", async () => {
    const result = await read(makePdf([lines, { draw: FULL_PAGE + drawLines(["Envelope ID: 1F3C-22A0"]) }]));
    assert.ok(result.ok);
    assert.deepEqual(result.notes, ["picture-page"]);
  });

  test("hidden text with no picture is read, with a warning", async () => {
    const result = await read(makePdf([{ draw: drawLines(lines) + drawLines(["The Freelancer gives up all rights."], { hidden: "unpainted" }) }]));
    assert.ok(result.ok);
    assert.deepEqual(result.notes, ["hidden-text"]);
  });

  test("an answer typed into a form box isn't in the text, so there's a warning", async () => {
    const result = await read(makePdf([["The Client will pay this fee:"]], { formAnswer: "900 pounds" }));
    assert.ok(result.ok);
    assert.doesNotMatch(result.text, /900/);
    assert.deepEqual(result.notes, ["added-words"]);
    assert.match(explainNote("added-words"), /hasn't read them/);
  });
});

describe("a file that could freeze the browser is turned away", () => {
  test("one over the size limit, without reading it", async () => {
    const huge = new Blob([new Uint8Array(25_000_001)]);
    huge.arrayBuffer = () => assert.fail("the file was read");
    assert.deepEqual(await readDocument(huge, "contract.pdf"), { ok: false, reason: "too-big" });
  });

  test("a small Word file that unpacks to something enormous", async () => {
    const bomb = makeDocx({ body: p("The Client will pay.") }, { "word/more.xml": new Uint8Array(25_000_000) });
    assert.ok(bomb.length < 50_000);
    assert.deepEqual(await read(bomb), { ok: false, reason: "too-big" });
  });

  test("a PDF with too many pages", async () => {
    assert.deepEqual(await read(makePdf(Array.from({ length: 501 }, () => []))), { ok: false, reason: "too-big" });
  });

  test("text over the limit Redline can check", async () => {
    const line = "The Client will pay the Freelancer for the work. ".repeat(20);
    assert.deepEqual(await read(makeDocx({ body: p(line).repeat(80) })), { ok: false, reason: "too-long" });
    assert.deepEqual(await read(makePdf(layOutPages(line.repeat(80)))), { ok: false, reason: "too-long" });
  });
});

describe("a contract that isn't in English is turned away", () => {
  const others = {
    Spanish: "El Cliente pagar\u00e1 al Freelance en un plazo de treinta d\u00edas desde la recepci\u00f3n de la factura, y el Freelance entregar\u00e1 los trabajos descritos en el anexo. ",
    Dutch: "De Opdrachtgever betaalt de Opdrachtnemer binnen dertig dagen na ontvangst van de factuur, en de Opdrachtnemer levert het werk of een deel daarvan op tijd. ",
    German: "Der Auftraggeber zahlt dem Auftragnehmer das vereinbarte Honorar innerhalb von drei\u00dfig Tagen, und die Rechte an dem Werk gehen erst mit der Zahlung an ihn \u00fcber. ",
    Russian: "\u0417\u0430\u043a\u0430\u0437\u0447\u0438\u043a \u043e\u043f\u043b\u0430\u0447\u0438\u0432\u0430\u0435\u0442 \u0440\u0430\u0431\u043e\u0442\u0443 \u0432 \u0442\u0435\u0447\u0435\u043d\u0438\u0435 \u0442\u0440\u0438\u0434\u0446\u0430\u0442\u0438 \u0434\u043d\u0435\u0439. ",
    Japanese: "\u767a\u6ce8\u8005\u306f\u8acb\u6c42\u66f8\u3092\u53d7\u3051\u53d6\u3063\u3066\u304b\u3089\u4e09\u5341\u65e5\u4ee5\u5185\u306b\u652f\u6255\u3046\u3002",
  };
  for (const [language, sentence] of Object.entries(others)) {
    test(language, async () => {
      assert.deepEqual(await read(makeDocx({ body: p(sentence).repeat(5) })), { ok: false, reason: "not-english" });
    });
  }

  test("both English sample contracts are let through, with foreign names in them", async () => {
    for (const name of ["adhesion-contract", "clean-contract"] as const) {
      const text = `${readFixture(name).text}\nSociedad An\u00f3nima de Dise\u00f1o y Comunicaci\u00f3n, Calle de Alcal\u00e1, Madrid, Espa\u00f1a`;
      assert.ok((await read(makeDocx({ body: text.split("\n").map((line) => p(line)).join("") }))).ok);
    }
  });
});
