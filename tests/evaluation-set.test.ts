// Checks the evaluation set itself: the agreements and their answer keys agree
// with each other and with the brief's requirements. Nothing here runs the
// analysis. Set EVALUATION_AGREEMENTS to check a copy of the folder.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

type Severity = "High" | "Medium" | "Low";

interface Risk {
  id: string;
  riskType: string;
  severity: Severity;
  reason?: string;
  sentences: string[];
}

interface Key {
  document: string;
  about: string;
  reasonable: boolean;
  planted: Risk[];
  acceptable: Risk[];
  notHigh: { id: string; reason: string; sentences: string[] }[];
  unanswerable: {
    question: string;
    tempting: boolean;
    why: string;
    nearestSentences: string[];
  }[];
  answerable: { question: string; answer: string; sentences: string[] }[];
  aiInstruction?: { sentences: string[]; note: string };
  reviewNotes: string[];
}

const folder =
  process.env.EVALUATION_AGREEMENTS ??
  join(import.meta.dirname, "..", "evaluation", "agreements");

// The brief's names, each with the severities the brief allows it.
const FIXED_CHECKS: Record<string, Severity[]> = {
  "Unlimited liability": ["High"],
  "Losing earlier work": ["High"],
};
const STARTER_RED_LINES: Record<string, Severity[]> = {
  "Payment later than 30 days after invoice, or only once the client is paid": ["Medium", "High"],
  "Ownership passes to the client before they have paid": ["High"],
  "Non-compete": ["High"],
  "Client can end the job without paying for work already done": ["High"],
  "Client can end the job at short notice, with payment for work done": ["Low"],
  "Client can change the terms on their own": ["Medium"],
  "Disputes must go to private arbitration, or no group claims": ["Low"],
  "Automatic renewal or a fee for leaving": ["Medium"],
};
const NAMED = { ...FIXED_CHECKS, ...STARTER_RED_LINES };
const SLOW_PAYMENT =
  "Payment later than 30 days after invoice, or only once the client is paid";

const files = readdirSync(folder).sort();
const set = files
  .filter((file) => file.endsWith(".json"))
  .map((file) => {
    const key = JSON.parse(readFileSync(join(folder, file), "utf8")) as Key;
    const text = readFileSync(join(folder, file.replace(/\.json$/, ".txt")), "utf8");
    return { file, key, text };
  });

function quotedSentences(key: Key): string[] {
  return [
    ...key.planted.flatMap((risk) => risk.sentences),
    ...key.acceptable.flatMap((risk) => risk.sentences),
    ...key.notHigh.flatMap((entry) => entry.sentences),
    ...key.unanswerable.flatMap((entry) => entry.nearestSentences),
    ...key.answerable.flatMap((entry) => entry.sentences),
    ...(key.aiInstruction?.sentences ?? []),
  ];
}

/** Why a quote is not one complete sentence of the text, or null if it is. */
function quoteProblem(text: string, quote: string): string | null {
  const at = text.indexOf(quote);
  if (at === -1) return "not found word for word";
  if (text.indexOf(quote, at + 1) !== -1) return "found more than once";
  if (/\n/.test(quote)) return "runs over a line break";
  if (!/[.!?]$/.test(quote)) return "does not end a sentence";
  if (/[.!?] ["(]?[A-Z]/.test(quote)) return "holds more than one sentence";

  const lineStart = text.lastIndexOf("\n", at) + 1;
  const before = text.slice(lineStart, at);
  // A clause number, letter or short heading may come first on the line.
  const opensLine =
    /^(?:(?:[A-Z]?\d+(?:\.\d+)*|[A-Z])\. ?|\d+(?:\.\d+)+ |- |\([a-z0-9]+\) )?$/.test(before);
  const followsSentence = /[.!?]["”)]? $/.test(before);
  if (!opensLine && !followsSentence) return "does not start a sentence";

  const after = text.slice(at + quote.length);
  if (!/^(?:$|\n| ["“(]?[A-Z0-9€£$])/.test(after)) return "stops before the sentence ends";
  return null;
}

function agreementsWith(riskType: string): string[] {
  return set
    .filter(({ key }) => key.planted.some((risk) => risk.riskType === riskType))
    .map(({ file }) => file);
}

test("there are 20 agreements numbered 01 to 20, each with one key", () => {
  assert.equal(set.length, 20);
  assert.equal(files.length, 40, `unexpected files: ${files.join(", ")}`);
  set.forEach(({ file, key }, index) => {
    assert.equal(file.slice(0, 3), `${String(index + 1).padStart(2, "0")}-`);
    assert.equal(key.document, file.replace(/\.json$/, ".txt"));
  });
});

test("no two agreements share their text", () => {
  const owner = new Map<string, string>();
  for (const { file, text } of set) {
    for (const line of text.split("\n").filter((line) => line.length > 120)) {
      assert.equal(owner.get(line) ?? file, file, `${file} repeats: ${line}`);
      owner.set(line, file);
    }
  }
  assert.equal(new Set(set.map(({ text }) => text)).size, set.length);
});

test("five agreements are reasonable and expect no High flag", () => {
  const reasonable = set.filter(({ key }) => key.reasonable);
  assert.equal(reasonable.length, 5);
  for (const { file, key } of reasonable) {
    assert.deepEqual(key.planted, [], file);
    assert.ok(key.acceptable.every((risk) => risk.severity !== "High"), file);
    assert.ok(key.notHigh.length >= 3, `${file} has too few clauses that look like risks`);
  }
  for (const { file, key } of set.filter(({ key }) => !key.reasonable)) {
    assert.ok(key.planted.length > 0, `${file} has no planted risk`);
  }
});

test("every quoted sentence is one whole sentence, word for word in its agreement", () => {
  for (const { file, key, text } of set) {
    for (const quote of quotedSentences(key)) {
      const problem = quoteProblem(text, quote);
      assert.equal(problem, null, `${file}: ${problem}: ${quote}`);
    }
  }
});

test("every risk, acceptable flag and fair clause shows at least one sentence", () => {
  for (const { file, key } of set) {
    for (const entry of [...key.planted, ...key.acceptable, ...key.notHigh, ...key.answerable]) {
      assert.ok(entry.sentences.length > 0, `${file}: ${JSON.stringify(entry)}`);
    }
  }
});

test("ids are unique within each key", () => {
  for (const { file, key } of set) {
    const ids = [...key.planted, ...key.acceptable, ...key.notHigh].map((entry) => entry.id);
    assert.deepEqual(ids, [...new Set(ids)], file);
  }
});

test("severities follow the brief, and other risks explain theirs", () => {
  for (const { file, key } of set) {
    for (const risk of key.planted) {
      const allowed = NAMED[risk.riskType];
      if (allowed) {
        assert.ok(allowed.includes(risk.severity), `${file}: ${risk.id} is ${risk.severity}`);
      } else {
        assert.match(risk.riskType, /^Other: \S/, `${file}: ${risk.id}`);
        assert.ok(risk.reason, `${file}: ${risk.id} needs a reason`);
      }
      assert.ok(["High", "Medium", "Low"].includes(risk.severity), `${file}: ${risk.id}`);
    }
    for (const risk of key.acceptable) {
      assert.ok(["High", "Medium", "Low"].includes(risk.severity), `${file}: ${risk.id}`);
      assert.ok(risk.riskType in NAMED || /^Other: \S/.test(risk.riskType), `${file}: ${risk.id}`);
      assert.ok(risk.reason, `${file}: ${risk.id} needs a reason`);
    }
  }
});

test("no sentence is both a High risk and marked as must not be High", () => {
  for (const { file, key } of set) {
    const high = [...key.planted, ...key.acceptable]
      .filter((risk) => risk.severity === "High")
      .flatMap((risk) => risk.sentences);
    for (const sentence of key.notHigh.flatMap((entry) => entry.sentences)) {
      assert.ok(!high.includes(sentence), `${file}: ${sentence}`);
    }
  }
});

test("both fixed checks are planted in at least six agreements", () => {
  for (const riskType of Object.keys(FIXED_CHECKS)) {
    assert.ok(agreementsWith(riskType).length >= 6, riskType);
  }
});

test("every starter red line is planted in at least two agreements", () => {
  for (const riskType of Object.keys(STARTER_RED_LINES)) {
    assert.ok(agreementsWith(riskType).length >= 2, riskType);
  }
});

test("slow payment sits beside each fixed check, so ranking can be tested", () => {
  const slow = agreementsWith(SLOW_PAYMENT);
  for (const riskType of Object.keys(FIXED_CHECKS)) {
    const both = agreementsWith(riskType).filter((file) => slow.includes(file));
    assert.ok(both.length >= 2, `${riskType}: ${both.join(", ")}`);
  }
});

test("each key has three or four unanswered questions, one tempting, and one or two answered", () => {
  for (const { file, key } of set) {
    assert.ok([3, 4].includes(key.unanswerable.length), file);
    assert.ok([1, 2].includes(key.answerable.length), file);
    assert.ok(key.unanswerable.some((entry) => entry.tempting), `${file} has no tempting question`);
    for (const entry of key.unanswerable) {
      assert.equal(entry.tempting, entry.nearestSentences.length > 0, `${file}: ${entry.question}`);
    }
  }
});
