import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AnswerOutcome } from "../../lib/analysis/answer.ts";
import type { AnalysisOutcome } from "../../lib/analysis/analyse.ts";
import type { ModelUsage } from "../../lib/analysis/model.ts";

/** One request to the model: what came back, or why nothing did. */
export type Call = {
  asked: string;
  seconds: number;
  /** In US dollars. */
  cost: number;
  /** "reported" is OpenRouter's own figure. "estimated" is a ceiling worked out here. */
  costIs: "reported" | "estimated";
  finishReason?: string;
  usage?: ModelUsage;
  /** The model's own words, before any check. */
  reply?: string;
  error?: string;
};

type Saved = { agreement: string; startedAt: string; seconds: number; calls: Call[] };
export type AnalysisResult = Saved & { kind: "analysis"; run: number; outcome: AnalysisOutcome };
export type QuestionResult = Saved & { kind: "answerable" | "unanswerable"; number: number; question: string; outcome: AnswerOutcome };
export type Result = AnalysisResult | QuestionResult;

/** What every result in a folder was made with. */
export type RunRecord = {
  startedAt: string;
  commit: string;
  model: string;
  fingerprint: string;
  settings: Record<string, unknown>;
  /** Paid for, or possibly paid for, with no result to show for it. */
  unfinished: { id: string; because: string; calls: Call[] }[];
};

/** Where a result is kept, which is also its name: "01-hotel-brand-identity/run-1". */
export function idOf(result: Result): string {
  return `${result.agreement}/${result.kind === "analysis" ? `run-${result.run}` : `${result.kind}-${result.number}`}`;
}

/** Written beside the file and moved into place, so a crash can't leave half a result. */
export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.part`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${path}.part`, path);
}

export function readRecord(folder: string): RunRecord | null {
  const path = join(folder, "run.json");
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as RunRecord) : null;
}

export function readResults(folder: string): Result[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort()
    .flatMap((name) => readdirSync(join(folder, name)).filter((file) => file.endsWith(".json")).sort()
      .map((file) => JSON.parse(readFileSync(join(folder, name, file), "utf8")) as Result));
}

export function callsIn(results: Result[], record: RunRecord | null): Call[] {
  return [...results, ...(record?.unfinished ?? [])].flatMap(({ calls }) => calls);
}

export function totalCost(calls: Call[]): number {
  return calls.reduce((sum, { cost }) => sum + cost, 0);
}
