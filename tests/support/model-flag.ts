/** One flag as the model sends it. */
export type ModelFlag = {
  quotes: string[];
  reading: string;
  costsPerson: boolean;
  checkId: string;
  /** Sent only when the person has written red lines. */
  ownRedLines?: string[];
  paidOnlyAfterClientIsPaid: boolean;
  barsOtherWork: boolean;
  severity: string;
  claim: string;
  notCovered: string | null;
  dependsOn: string | null;
  gist: string;
};

/** A complete, well-formed flag, for a test to change only what it is about. */
export function modelFlag(changes: Partial<ModelFlag> = {}): ModelFlag {
  return {
    quotes: [],
    reading: "The Freelancer pays the Client.",
    costsPerson: true,
    checkId: "other",
    paidOnlyAfterClientIsPaid: false,
    barsOtherWork: true,
    severity: "Medium",
    claim: "A claim.",
    notCovered: null,
    dependsOn: null,
    gist: "A gist",
    ...changes,
  };
}
