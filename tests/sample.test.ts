import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { isAnalysisOf } from "../lib/analysis/check-analysis.ts";
import { STARTER_RED_LINES, FIXED_CHECKS } from "../lib/analysis/red-lines.ts";
import type { Analysis } from "../lib/analysis/types.ts";
import { readSample } from "../lib/sample.ts";
import { renderSample, wordsIn } from "./support/render.ts";

type Stored = { madeOn: string; text: string; analysis: Analysis };
const read = (name: string) => readFileSync(new URL(`../sample/${name}`, import.meta.url), "utf8");
const stored = (): Stored => JSON.parse(read("result.json"));
const { text, analysis } = stored();

/** The stored sample after a change to a copy of it. */
function changed(change: (sample: Stored) => void): Stored {
  const copy = stored();
  change(copy);
  return copy;
}

const shown = (sample: Stored) => renderSample(readSample(sample));
/** Each piece of HTML that starts at one tag and ends at another, as words. */
const pieces = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map(([, inside]) => wordsIn(inside!).trim());
const plain = (words: string) => words.replace(/’/g, "'").trim();

describe("the stored sample", () => {
  test("is a whole analysis of the agreement in the repo, and passes the product's source check", () => {
    assert.equal(text, read("agreement.txt").trim());
    assert.ok(isAnalysisOf(text, analysis));
  });

  test("ran every fixed check and starter red line, as a freelance agreement", () => {
    assert.deepEqual(analysis.checks, [...FIXED_CHECKS, ...STARTER_RED_LINES].map(({ id, text }) => ({ id, text })));
    assert.equal(analysis.untuned, false);
  });

  test("is refused when a quoted sentence is altered", () => {
    for (const [index, { sources }] of analysis.flags.entries()) {
      const altered = changed((sample) => {
        sample.analysis.flags[index]!.sources[0]!.text = sources[0]!.text.replace(/\bthe\b/i, "any");
      });
      assert.notDeepEqual(altered, stored());
      assert.throws(() => shown(altered), /isn't a whole analysis/);
    }
  });

  test("is refused when the agreement changes under it", () => {
    assert.throws(() => shown(changed((sample) => { sample.text = sample.text.replace("60 days", "30 days"); })), /isn't a whole analysis/);
  });

  test("is refused when it left a flag out, which the page wouldn't say", () => {
    assert.throws(() => shown(changed((sample) => { sample.analysis.droppedClaims = "minor"; })), /left a flag out/);
  });
});

describe("what the landing page shows", () => {
  const html = shown(stored());
  const [sheet, list] = [html.slice(0, html.indexOf("<ol")), html.slice(html.indexOf("<ol"))];

  test("is the whole agreement", () => {
    const paper = wordsIn(sheet.slice(0, sheet.indexOf("</article>")).replace(/<button.*?<\/button>/gs, ""));
    assert.equal(paper.replace(/\s+/g, ""), plain(text).replace(/\s+/g, ""));
  });

  test("is every stored flag in its stored order, with its own severity, words, sentence and suggested wording", () => {
    const rows = pieces(list, /<li class="flag"(.*?<\/details>)/gs);
    const expected = analysis.flags.map(({ severity, claim, notCovered, dependsOn, sources, counterOffer }) =>
      [severity, [claim, notCovered, dependsOn].filter(Boolean).join(" "), ...sources.map((source) => source.text), counterOffer].map(plain));
    assert.equal(rows.length, expected.length);
    for (const [index, row] of rows.entries()) {
      const lines = row.split("\n").map((line) => line.trim());
      for (const line of expected[index]!) assert.ok(lines.includes(line), `${line}\nisn't in\n${row}`);
    }
  });

  test("puts each flag's tab on the clause that holds its sentence", () => {
    const tabbed = sheet.split('<div class="clause"').filter((clause) => clause.includes("<button"));
    assert.equal(tabbed.length, analysis.flags.length);
    for (const { severity, gist, sources } of analysis.flags) {
      const clause = tabbed.find((clause) => wordsIn(clause).includes(plain(sources[0]!.text)));
      assert.ok(clause && wordsIn(clause).includes(plain(gist)) && clause.includes(`data-severity="${severity}"`), gist);
    }
  });

  test("names as unflagged only the checks that flagged nothing", () => {
    const listed = wordsIn(list.slice(list.indexOf("Also checked, nothing flagged")));
    const flagged = new Set(analysis.flags.map(({ checkId }) => checkId));
    for (const { id, text } of analysis.checks) assert.equal(listed.includes(text), !flagged.has(id), text);
  });

  test("follows the stored result when it changes", () => {
    const html = shown(changed((sample) => { sample.analysis.flags[0]!.claim = "A different claim."; }));
    assert.equal(html.split("A different claim.").length - 1, 2);
    assert.ok(!html.includes(analysis.flags[0]!.claim));
  });
});
