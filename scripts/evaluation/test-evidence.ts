import { spawnSync } from "node:child_process";

/** The tests that settle the two rows the real model has no part in. */
export const EVIDENCE = {
  altered: [
    ["tests/analysis.test.ts", "a flag that can't be backed word for word is dropped whole"],
    ["tests/summary.test.ts", "a summary point that can't be backed word for word is dropped whole"],
    ["tests/question.test.ts", "an answer that can't be backed is reported as that, and never as a silent document"],
  ],
  scanned: [
    ["tests/document-reader.test.ts", "pages that are only pictures"],
    ["tests/document-reader.test.ts", "one picture page among readable ones, since its terms would go unread"],
    ["tests/document-reader.test.ts", "a photo"],
    ["tests/document-reader.test.ts", "a scan with hidden text behind it"],
    ["tests/document-reader.test.ts", "each with its own message"],
  ],
} as const;

export type Evidence = { file: string; name: string; passed: boolean; cases: number };

/** Runs the named tests now. One that didn't run, or was skipped, hasn't passed. */
export function runEvidence(root: string, wanted: readonly (readonly [string, string])[]): Evidence[] {
  const files = [...new Set(wanted.map(([file]) => file))];
  const outputs = new Map(files.map((file) => [file, runTests(root, file)]));
  return wanted.map(([file, name]) => ({ file, name, ...readTap(outputs.get(file)!, name) }));
}

function runTests(root: string, file: string): string {
  // Set by a test runner for its children, and it would change the output.
  const { NODE_TEST_CONTEXT: _, ...env } = process.env;
  return spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], { cwd: root, env, encoding: "utf8", maxBuffer: 50_000_000 }).stdout;
}

/** Whether a named test or group passed in TAP output, and how many tests it holds. */
export function readTap(tap: string, name: string): Pick<Evidence, "passed" | "cases"> {
  const lines = tap.split("\n");
  // TAP puts a backslash before these characters.
  const escaped = name.replace(/[\\#]/g, "\\$&");
  const result = lines.findIndex((line) => /^\s*(?:not )?ok \d+ - /.test(line) && line.replace(/^\s*(?:not )?ok \d+ - /, "") === escaped);
  if (result < 0) return { passed: false, cases: 0 };
  const indent = /^\s*/.exec(lines[result]!)![0];
  const opening = lines.lastIndexOf(`${indent}# Subtest: ${escaped}`, result);
  const inside = lines.slice(opening + 1, result).filter((line) => new RegExp(`^${indent}    (?:not )?ok \\d+ - `).test(line));
  const passed = !lines[result]!.trim().startsWith("not ok") && inside.every((line) => !line.trim().startsWith("not ok") && !/ # (?:SKIP|TODO)\b/.test(line));
  return { passed, cases: Math.max(inside.length, 1) };
}
