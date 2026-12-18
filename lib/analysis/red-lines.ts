/** High is hard to undo. Medium is recoverable or limited. Low is doubtful or situational. */
export const SEVERITIES = ["High", "Medium", "Low"] as const;
export type Severity = (typeof SEVERITIES)[number];

/**
 * Something to look for in a document. `id` is how a flag says what it came
 * under, so no two in one analysis can share it.
 */
export type RedLine = { id: string; text: string; severity: Severity };

/** Run on every document. Never stored with a person's red lines, so never removable. */
export const FIXED_CHECKS: readonly RedLine[] = [
  { id: "unlimited-liability", text: "Unlimited liability: no cap on what the freelancer may have to pay", severity: "High" },
  { id: "losing-earlier-work", text: "Losing earlier work: the client takes ownership of things made before this job", severity: "High" },
];

/** The one red line whose severity depends on what the clause says. */
const LATE_PAYMENT = "late-payment";

/** The one red line a clause can look like without being. */
const NON_COMPETE = "non-compete";

/** What a new person's list starts with. The wording and severities are PRD.md's. */
export const STARTER_RED_LINES: readonly RedLine[] = [
  { id: LATE_PAYMENT, text: "Payment later than 30 days after invoice, or only once the client is paid", severity: "Medium" },
  { id: "ownership-before-payment", text: "Ownership passes to the client before they have paid", severity: "High" },
  { id: NON_COMPETE, text: "Non-compete: limits who else the freelancer may work for", severity: "High" },
  { id: "ending-without-pay", text: "Client can end the job without paying for work already done", severity: "High" },
  { id: "short-notice-ending", text: "Client can end the job at short notice, with payment for work done", severity: "Low" },
  { id: "client-changes-terms", text: "Client can change the terms on their own", severity: "Medium" },
  { id: "private-arbitration", text: "Disputes must go to private arbitration, or no group claims", severity: "Low" },
  { id: "renewal-or-exit-fee", text: "Automatic renewal or a fee for leaving", severity: "Medium" },
];

/** What a flag comes under when it is a risk that no check describes. */
export const OTHER = "other";

/**
 * Everything to check a document for, by id, fixed checks first. Throws if two
 * share an id, because one of them would then go unchecked without a word.
 */
export function checksInForce(redLines: readonly RedLine[]): Map<string, RedLine> {
  const checks = new Map<string, RedLine>();
  for (const check of [...FIXED_CHECKS, ...redLines]) {
    if (check.id === OTHER || checks.has(check.id)) throw new Error("Two checks can't share an id.");
    checks.set(check.id, check);
  }
  return checks;
}

export function isFixedCheck(id: string): boolean {
  return FIXED_CHECKS.some((check) => check.id === id);
}

/** Whether the person wrote it, as opposed to a starter red line or a fixed check. */
export function isOwn({ id }: { id: string }): boolean {
  return !isFixedCheck(id) && !STARTER_RED_LINES.some((redLine) => redLine.id === id);
}

/**
 * The check a flag belongs under, given where the model put it. A non-compete is
 * always High, so a clause that leaves the person free to work for anyone, such as
 * one about reusing this job's drawings, can't be one. It is still a risk, ranked
 * like any other that no check describes.
 */
export function checkItFits(id: string, barsOtherWork: boolean): string {
  return id === NON_COMPETE && !barsOtherWork ? OTHER : id;
}

/** The severity of a flag that came under a check. The model has no say in it. */
export function severityUnder(check: RedLine, paidOnlyAfterClientIsPaid: boolean): Severity {
  return check.id === LATE_PAYMENT && paidOnlyAfterClientIsPaid ? "High" : check.severity;
}
