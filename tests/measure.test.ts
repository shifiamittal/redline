// Checks the test sets npm run eval measures, and how a run over any of them is counted.
// Nothing here uses the network.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import type { Model } from "../lib/analysis/model.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { compareRuns, describeRun, measureEvaluateRun, newestSaved, runDocuments, saveRun } from "../scripts/evaluation/measure.ts";
import { writeJson } from "../scripts/evaluation/results.ts";
import { CHECK_FOR_TYPE, readManifestSet, SETS } from "../scripts/evaluation/sets.ts";
import type { TestDocument, TestSet } from "../scripts/evaluation/sets.ts";
import { scriptedModel } from "./support/scripted-model.ts";

const folder = join(import.meta.dirname, "..", "evaluation", "other-documents", "corpus");
const documents = readManifestSet(folder);
const timesIn = (text: string, sentence: string) => text.split(sentence).length - 1;

/** Every string under a key whose name ends in "sourceSentence", at any depth. */
function sentencesIn(value: unknown): string[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => (typeof inner === "string" ? (/sourceSentence$/i.test(key) ? [inner] : []) : sentencesIn(inner)));
}

describe("the other documents", () => {
  test("are 9, 3 of them clean, and 40 planted clauses", () => {
    assert.equal(documents.length, 9);
    assert.equal(documents.filter(({ planted }) => planted.length === 0).length, 3);
    assert.equal(documents.flatMap(({ planted }) => planted).length, 40);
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

describe("every set", () => {
  for (const { name, folder, read } of SETS) {
    test(`${name} has clean and planted documents, and every planted sentence is in its document`, () => {
      const set = read(join(import.meta.dirname, "..", folder));
      assert.ok(set.some(({ planted }) => planted.length === 0));
      assert.ok(set.some(({ planted }) => planted.length > 0));
      for (const { id, text, planted } of set) {
        for (const { sentences } of planted) {
          assert.ok(sentences.length > 0);
          for (const sentence of sentences) assert.ok(text.includes(sentence), `${id}: ${sentence}`);
        }
      }
    });
  }

  test("has its own name, since runs are saved under it", () => {
    assert.equal(new Set(SETS.map(({ name }) => name)).size, SETS.length);
  });

  test("counts only the types the brief names as in scope", () => {
    const freelance = SETS.find(({ name }) => name === "freelance")!;
    const planted = freelance.read(join(import.meta.dirname, "..", freelance.folder)).flatMap((document) => document.planted);
    assert.equal(planted.length, 57);
    for (const { clauseType, check } of planted) assert.equal(check === null, clauseType.startsWith("Other: "));
    assert.equal(planted.filter(({ check }) => check === null).length, 3);
  });
});

describe("counting a run", () => {
  const BAN = "You will not work for any rival for a year.";
  const CHANGE = "We can change these terms — at any time.";
  const CAP = "We will never owe you more than ten dollars.";
  const loaded: TestDocument = {
    id: "loaded",
    text: `${BAN}\n${CHANGE}\n${CAP}\n`,
    planted: [
      { id: "P-01", clauseType: "non-compete", check: CHECK_FOR_TYPE["non-compete"]!, sentences: [BAN] },
      { id: "P-02", clauseType: "unilateral-modification", check: CHECK_FOR_TYPE["unilateral-modification"]!, sentences: [CHANGE] },
      { id: "P-03", clauseType: "limitation-of-liability", check: null, sentences: [CAP] },
    ],
  };
  const clean: TestDocument = { id: "clean", text: "You water the garden on Mondays.\n", planted: [] };
  const set: TestSet = { name: "small", title: "Small set", folder: "small", read: () => [loaded, clean], limit: "Invented.", cleanShould: "should come back with no flags", evaluateRuns: "runs" };
  const made = { startedAt: "2026-01-02T03:04:05.678Z", commit: "abc", model: "a/model" };
  const runWith = async (model: Model, of = [loaded, clean]) => ({ set: set.name, ...made, ...await runDocuments(of, model) });

  test("a clause is found by its sentence, and its type is counted apart", async () => {
    const run = await runWith(scriptedModel({ flags: [{ quotes: [BAN], checkId: "other" }, { quotes: [CHANGE], checkId: "client-changes-terms" }] }), [loaded]);
    assert.deepEqual(run.scored[0]!.planted.map(({ found, rightType }) => [found, rightType]), [[true, false], [true, true], [false, false]]);
    const report = describeRun(run, set);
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
    assert.match(describeRun(run, set), /character for character: 1\/2 \(50\.0%\)/);
  });

  test("a document whose call fails is left out of every count, and the rest go on", async () => {
    const working = scriptedModel({ flags: [{ quotes: ["You water the garden on Mondays."] }] });
    const run = await runWith(async (request) => {
      if (JSON.stringify(request.messages).includes("rival for a year")) throw new Error("No connection.");
      return working(request);
    });
    assert.deepEqual(run.leftOut, [{ document: "loaded", because: "failed: No connection." }]);
    const report = describeRun(run, set);
    assert.match(report, /1 scored, 1 left out/);
    assert.match(report, /^Found: 0\/0 \(nothing to count\)$/m);
    assert.match(report, /^Flags on them: 1$/m);
  });

  test("a run is saved as text and JSON, named for when it started", async () => {
    const run = await runWith(scriptedModel());
    const out = mkdtempSync(join(tmpdir(), "other-documents-"));
    saveRun(out, run, set);
    assert.deepEqual(readdirSync(out).sort(), ["2026-01-02T03-04-05Z-small.json", "2026-01-02T03-04-05Z-small.txt"]);
    assert.throws(() => saveRun(out, run, set), /EEXIST/);
  });

  test("a clause with several sentences is found once, by any of them", async () => {
    const both: TestDocument = { ...loaded, planted: [{ id: "P-01", clauseType: "Non-compete", check: "non-compete", sentences: [CAP, BAN] }] };
    const run = await runWith(scriptedModel({ flags: [{ quotes: [BAN], checkId: "non-compete" }] }), [both]);
    const report = describeRun(run, set);
    assert.match(report, /^Found: 1\/1 /m);
    assert.match(report, /^  Non-compete -> non-compete: found 1\/1 \(100\.0%\), right type 1\/1/m);
  });

  test("sets are put side by side, each with its own counts", async () => {
    const run = await runWith(scriptedModel({ flags: [{ quotes: [BAN], checkId: "non-compete" }] }), [loaded]);
    const table = compareRuns([{ set, run }, { set: { ...set, title: "Empty" }, run: { ...run, scored: [] } }]);
    assert.match(table, /^\| Measure \| Small set \| Empty \|$/m);
    assert.match(table, /^\| Recall \| 1\/2 \| 0\/0 \|$/m);
  });

  describe("from saved runs", () => {
    const flag = (quote: string) => ({ checkId: "non-compete", severity: "High", gist: "", claim: "", notCovered: null, dependsOn: null, counterOffer: "", sources: [{ start: 0, end: quote.length, text: quote }] });
    const reply = JSON.stringify({ flags: [{ checkId: "non-compete", severity: "High", costsPerson: true, quotes: [BAN] }] });
    const saveAnalysis = (root: string, run: number, flags: unknown[]) => writeJson(join(root, "runs", "one", "loaded", `run-${run}.json`), {
      kind: "analysis", run, agreement: "loaded", startedAt: "", seconds: 1, calls: [{ asked: "contract_risks", seconds: 1, cost: 0.01, costIs: "reported", reply }],
      outcome: { ok: true, analysis: { flags, summary: { points: [] }, droppedClaims: "none" } },
    });
    const withRun = () => {
      const root = mkdtempSync(join(tmpdir(), "measure-"));
      writeJson(join(root, "runs", "one", "run.json"), { startedAt: "2026-01-03T00:00:00.000Z", commit: "abc", model: "a/model", fingerprint: "", settings: {}, unfinished: [] });
      saveAnalysis(root, 1, [flag(BAN)]);
      saveAnalysis(root, 2, []);
      return root;
    };

    test("only the first run of a document counts, and one that isn't there is left out", () => {
      const run = measureEvaluateRun(set, [loaded, clean], join(withRun(), "runs", "one"));
      assert.deepEqual(run.scored.map(({ document, shown }) => [document, shown.length]), [["loaded", 1]]);
      assert.deepEqual(run.leftOut.map(({ document }) => document), ["clean"]);
    });

    test("a newer run that only asked questions is passed over", () => {
      const root = withRun();
      writeJson(join(root, "runs", "two", "run.json"), { startedAt: "2026-01-08T00:00:00.000Z", commit: "abc", model: "a/model", fingerprint: "", settings: {}, unfinished: [] });
      writeJson(join(root, "runs", "two", "loaded", "answerable-1.json"), { kind: "answerable", number: 1, question: "?", agreement: "loaded", startedAt: "", seconds: 1, calls: [], outcome: { ok: false, reason: "failed" } });
      assert.equal(newestSaved(root, set)!.path, "runs/one");
    });

    test("the newest run of the set is used, and never another set's", async () => {
      const root = withRun();
      mkdirSync(join(root, "eval-runs"));
      const run = await runWith(scriptedModel());
      saveRun(join(root, "eval-runs"), run, set);
      saveRun(join(root, "eval-runs"), { ...run, set: "other", startedAt: "2026-01-09T00:00:00.000Z" }, { ...set, name: "other" });
      assert.equal(newestSaved(root, set)!.path, "runs/one");
      saveRun(join(root, "eval-runs"), { ...run, startedAt: "2026-01-04T00:00:00.000Z" }, set);
      assert.equal(newestSaved(root, set)!.path, "eval-runs/2026-01-04T00-00-00Z-small.json");
      assert.equal(newestSaved(root, { ...set, name: "none", evaluateRuns: undefined }), null);
    });
  });
});
