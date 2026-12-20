/**
 * Picks the flags for the review page and writes sample.json. It ran once:
 *
 *   node eval/review/pick.ts
 *
 * It takes the first run of each freelance agreement in the run below, sorts every
 * flag by a hash of its agreement and quotes, and keeps the first from each of
 * eight agreements. Nobody's opinion of a flag plays a part.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../../lib/analysis/red-lines.ts";
import { readResults } from "../../scripts/evaluation/results.ts";
import { flagsIn } from "../../scripts/evaluation/score.ts";
import { readAgreements } from "../../scripts/evaluation/set.ts";

const SIZE = 8;
const RUN = "evaluation/again/full-check-1";
const root = fileURLToPath(new URL("../..", import.meta.url));
const texts = new Map(readAgreements(join(root, "evaluation/agreements")).map(({ name, text }) => [name, text]));
const names = new Map([...FIXED_CHECKS, ...STARTER_RED_LINES].map(({ id, text }) => [id, text]));

const every = readResults(join(root, RUN)).flatMap((result) => result.kind === "analysis" && result.run === 1
  ? flagsIn(result).map(({ id, flag }) => ({
      id, agreement: result.agreement, flag,
      order: createHash("sha256").update([result.agreement, flag.checkId, ...flag.sources.map(({ text }) => text)].join("\n")).digest("hex"),
    }))
  : []);
const used = new Set<string>();
const picked = every.sort((a, b) => a.order.localeCompare(b.order))
  .filter(({ agreement }) => !used.has(agreement) && used.add(agreement)).slice(0, SIZE)
  .sort((a, b) => a.id.localeCompare(b.id));

const flags = picked.map(({ id, agreement, flag }, i) => ({
  number: i + 1, id, agreement, severity: flag.severity,
  clauseType: names.get(flag.checkId) ?? "Other: any other risk to the reader",
  title: flag.gist,
  explanation: [flag.claim, flag.notCovered, flag.dependsOn].filter(Boolean),
  quotes: flag.sources.map(({ text }) => text),
  suggestedWording: flag.counterOffer,
  text: texts.get(agreement)!,
}));
writeFileSync(fileURLToPath(new URL("sample.json", import.meta.url)), `${JSON.stringify({ run: RUN, outOf: every.length, flags }, null, 2)}\n`, { flag: "wx" });
console.log(flags.map(({ id, severity, title }) => `${id}  ${severity}  ${title}`).join("\n"));
