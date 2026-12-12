import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { readPdf } from "../lib/document-reader.ts";
import { readFixture } from "./support/fixtures.ts";
import { layOutPages, makePdf } from "./support/make-pdf.ts";
import { modelFlag } from "./support/model-flag.ts";

const contract = readFixture("adhesion-contract");
const planted = contract.planted.flatMap((risk) => risk.sentences);
const pages = layOutPages(contract.text);

const blob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: "application/pdf" });
const read = (bytes: Uint8Array<ArrayBuffer>) => readPdf(blob(bytes));

async function readContract() {
  const result = await read(makePdf(pages));
  assert.ok(result.ok);
  return result.text;
}

async function sourcesFor(text: string, quote: string) {
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: [] }, async () => ({
    text: JSON.stringify({ flags: [modelFlag({ quotes: [quote] })] }),
    finishReason: "stop",
  }));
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

  test("a file that isn't a PDF", async () => {
    assert.deepEqual(await read(Uint8Array.from(Buffer.from("Just some words."))), { ok: false, reason: "unreadable" });
  });

  test("an empty file", async () => {
    assert.deepEqual(await read(new Uint8Array()), { ok: false, reason: "unreadable" });
  });

  test("a PDF missing its second half", async () => {
    const whole = makePdf(pages);
    assert.deepEqual(await read(whole.slice(0, whole.length / 2)), { ok: false, reason: "unreadable" });
  });
});
