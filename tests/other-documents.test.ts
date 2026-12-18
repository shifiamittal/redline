// Checks the documents in evaluation/other-documents and how a run over them is counted.
// Nothing here uses the network.

import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import type { Model } from "../lib/analysis/model.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { CHECK_FOR_TYPE, describeRun, readOtherDocuments, runOtherDocuments, saveRun } from "../scripts/evaluation/other-documents.ts";
import type { OtherDocument } from "../scripts/evaluation/other-documents.ts";
import { scriptedModel } from "./support/scripted-model.ts";

const folder = join(import.meta.dirname, "..", "evaluation", "other-documents", "corpus");
const documents = readOtherDocuments(folder);
const timesIn = (text: string, sentence: string) => text.split(sentence).length - 1;

/** Every string under a key whose name ends in "sourceSentence", at any depth. */
function sentencesIn(value: unknown): string[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => (typeof inner === "string" ? (/sourceSentence$/i.test(key) ? [inner] : []) : sentencesIn(inner)));
}

describe("the other documents", () => {
  test("are 9, 3 of them clean, and 40 planted clauses", () => {
    assert.equal(documents.length, 9);
    assert.equal(documents.filter(({ benign }) => benign).length, 3);
    assert.equal(documents.flatMap(({ planted }) => planted).length, 40);
    for (const { benign, planted } of documents) assert.equal(planted.length === 0, benign);
  });

  const { documents: entries } = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")) as {
    documents: { id: string; document: string; sidecar: string; questions?: string; unusualButHarmless: string[] }[];
  };
  for (const { id, document, sidecar, questions, unusualButHarmless } of entries) {
    test(`every sentence for ${id} is in its document exactly once`, () => {
      const text = readFileSync(join(folder, document), "utf8");
      const keys = [sidecar, ...(questions ? [questions] : [])].map((path) => JSON.parse(readFileSync(join(folder, path), "utf8")) as unknown);
      const sentences = [...keys.flatMap(sentencesIn), ...unusualButHarmless];
      for (const sentence of sentences) assert.equal(timesIn(text, sentence), 1, sentence);
      assert.ok(sentences.length >= documents.find((other) => other.id === id)!.planted.length);
    });
  }

  test("map their types only to checks Redline has", () => {
    const ids = [...FIXED_CHECKS, ...STARTER_RED_LINES].map((check) => check.id);
    for (const check of Object.values(CHECK_FOR_TYPE)) assert.ok(check === null || ids.includes(check), String(check));
  });
});

describe("counting a run", () => {
  const BAN = "You will not work for any rival for a year.";
  const CHANGE = "We can change these terms — at any time.";
  const CAP = "We will never owe you more than ten dollars.";
  const loaded: OtherDocument = {
    id: "loaded", benign: false, harmless: [],
    text: `${BAN}\n${CHANGE}\n${CAP}\n`,
    planted: [
      { id: "P-01", clauseType: "non-compete", sourceSentence: BAN },
      { id: "P-02", clauseType: "unilateral-modification", sourceSentence: CHANGE },
      { id: "P-03", clauseType: "limitation-of-liability", sourceSentence: CAP },
    ],
  };
  const clean: OtherDocument = { id: "clean", benign: true, harmless: [], text: "You water the garden on Mondays.\n", planted: [] };
  const made = { startedAt: "2026-01-02T03:04:05.678Z", commit: "abc", model: "a/model" };
  const runWith = async (model: Model, set = [loaded, clean]) => ({ ...made, ...await runOtherDocuments(set, model) });

  test("a clause is found by its sentence, and its type is counted apart", async () => {
    const run = await runWith(scriptedModel({ flags: [{ quotes: [BAN], checkId: "other" }, { quotes: [CHANGE], checkId: "client-changes-terms" }] }), [loaded]);
    assert.deepEqual(run.scored[0]!.planted.map(({ found, rightType }) => [found, rightType]), [[true, false], [true, true], [false, false]]);
    const report = describeRun(run);
    assert.match(report, /^Found: 2\/2 \(100\.0%\)$/m);
    assert.match(report, /^Found, and under the right type: 1\/2 \(50\.0%\)$/m);
    assert.match(report, /limitation-of-liability: 1 planted, 0 flagged anyway/);
    assert.match(report, /^ +em dash: 1\/1 \(100\.0%\)$/m);
    assert.match(report, /none of those below: 1\/1 /);
  });

  test("a retyped quote isn't grounded, and a clause whose flag was never shown isn't found", async () => {
    const run = await runWith(scriptedModel({ flags: [{ quotes: [CHANGE.replace("—", "-")], checkId: "client-changes-terms" }, { quotes: [BAN], checkId: "non-compete" }] }), [loaded]);
    assert.deepEqual(run.scored[0]!.returned.map(({ grounded }) => grounded), [false, true]);
    assert.equal(run.scored[0]!.planted[1]!.found, false);
    assert.match(describeRun(run), /character for character: 1\/2 \(50\.0%\)/);
  });

  test("a document whose call fails is left out of every count, and the rest go on", async () => {
    const working = scriptedModel({ flags: [{ quotes: ["You water the garden on Mondays."] }] });
    const run = await runWith(async (request) => {
      if (JSON.stringify(request.messages).includes("rival for a year")) throw new Error("No connection.");
      return working(request);
    });
    assert.deepEqual(run.leftOut, [{ document: "loaded", because: "failed: No connection." }]);
    const report = describeRun(run);
    assert.match(report, /1 scored, 1 left out/);
    assert.match(report, /^Found: 0\/0 \(nothing to count\)$/m);
    assert.match(report, /^Flags on them: 1$/m);
  });

  test("a run is saved as text and JSON, named for when it started", async () => {
    const run = await runWith(scriptedModel());
    const out = mkdtempSync(join(tmpdir(), "other-documents-"));
    saveRun(out, run);
    assert.deepEqual(readdirSync(out).sort(), ["2026-01-02T03-04-05Z.json", "2026-01-02T03-04-05Z.txt"]);
    assert.throws(() => saveRun(out, run), /EEXIST/);
  });
});
