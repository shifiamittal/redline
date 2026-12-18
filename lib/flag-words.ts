import type { Flag } from "./analysis/types.ts";

/** Everything a flag says about its sentences, as one paragraph. */
export function wordsOf({ claim, notCovered, dependsOn }: Flag): string {
  return [claim, notCovered, dependsOn].filter((part) => part !== null).join(" ");
}
