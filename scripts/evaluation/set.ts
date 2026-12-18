import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXED_CHECKS, OTHER, STARTER_RED_LINES } from "../../lib/analysis/red-lines.ts";
import type { Severity } from "../../lib/analysis/red-lines.ts";

export type Risk = { id: string; riskType: string; severity: Severity; sentences: string[] };

/** The parts of an answer key that scoring uses. See evaluation/README.md. */
export type Key = {
  reasonable: boolean;
  planted: Risk[];
  acceptable: Risk[];
  notHigh: { id: string; reason: string; sentences: string[] }[];
  unanswerable: { question: string; tempting: boolean; why: string }[];
  answerable: { question: string; answer: string; sentences: string[] }[];
};

/** `name` is the file name without its ending, such as "01-hotel-brand-identity". */
export type Agreement = { name: string; text: string; key: Key };

export function readAgreements(folder: string): Agreement[] {
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({
      name: file.replace(/\.json$/, ""),
      text: readFileSync(join(folder, file.replace(/\.json$/, ".txt")), "utf8"),
      key: JSON.parse(readFileSync(join(folder, file), "utf8")) as Key,
    }));
}

/** Changes if any file in these folders does, so results from two versions are never mixed. */
export function fingerprint(folders: string[]): string {
  const hash = createHash("sha256");
  for (const folder of folders) {
    for (const file of readdirSync(folder).sort()) hash.update(`${file}\0`).update(readFileSync(join(folder, file))).update("\0");
  }
  return hash.digest("hex");
}

/**
 * The check a planted risk should be flagged under. The keys use the brief's
 * names, and a check's text is that name or starts with it and a colon.
 */
export function checkFor(riskType: string): string {
  if (riskType.startsWith("Other: ")) return OTHER;
  const check = [...FIXED_CHECKS, ...STARTER_RED_LINES].find(({ text }) => text === riskType || text.startsWith(`${riskType}:`));
  if (!check) throw new Error(`No check is called "${riskType}".`);
  return check.id;
}
