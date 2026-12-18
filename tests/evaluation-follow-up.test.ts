// Checks the follow-up set's keys against its agreements. Nothing here runs the analysis.

import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { sourceProblem } from "../scripts/evaluation/score.ts";
import { checkFor, readAgreements } from "../scripts/evaluation/set.ts";

const agreements = readAgreements(join(import.meta.dirname, "..", "evaluation", "follow-up", "agreements"));

test("every sentence a key quotes is a whole sentence of its agreement, word for word", () => {
  for (const { name, text, key } of agreements) {
    for (const sentence of [...key.planted, ...key.acceptable, ...key.notHigh].flatMap(({ sentences }) => sentences)) {
      const start = text.indexOf(sentence);
      assert.equal(sourceProblem({ start, end: start + sentence.length, text: sentence }, text), null, `${name}: ${sentence}`);
    }
  }
});

test("six agreements each have a ban on other work, and six are reasonable with nothing High", () => {
  const isBan = ({ riskType }: { riskType: string }) => checkFor(riskType) === "non-compete";
  assert.deepEqual(agreements.map(({ key }) => key.planted.filter(isBan).length), [1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]);
  for (const { name, key } of agreements.filter(({ key }) => key.reasonable)) {
    assert.ok(![...key.planted, ...key.acceptable].some(({ severity }) => severity === "High"), name);
  }
  assert.equal(agreements.filter(({ key }) => key.reasonable).length, 6);
});
