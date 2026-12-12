import type { Person } from "../access.ts";
import { asChecks, loadRedLines } from "../red-line-list.ts";
import { analyse } from "./analyse.ts";
import type { AnalysisInput } from "./analyse.ts";
import { handleModelRequest, problem } from "./model-route.ts";
import type { EndpointOptions } from "./model-route.ts";
import { STARTER_RED_LINES } from "./red-lines.ts";
import type { RedLine } from "./red-lines.ts";
import { FREELANCE_ANSWERS } from "./types.ts";
import type { FreelanceAnswer } from "./types.ts";

const MESSAGES = {
  "bad-request": "Redline needs your contract's text, and an answer to whether it's a freelance agreement. Fill in both, then try again.",
  "not-connected": "Redline isn't connected to an AI provider yet, so it can't check contracts. Your contract wasn't sent to one.",
  failed: "The AI provider didn't answer, so your contract hasn't been checked. Wait a minute, then try again.",
  "cut-off": "The AI provider stopped partway through, so Redline threw the result away. Try again.",
  malformed: "The AI provider sent back something Redline couldn't use, so your contract hasn't been checked. Try again.",
  unexpected: "Something went wrong, so your contract hasn't been checked. Try again.",
};

const NO_RED_LINES = "Redline couldn't load your red lines, so it hasn't checked your contract or sent it to the AI provider. Wait a minute, then try again.";

/**
 * Answers a request to analyse a document. The red lines are read here, as the
 * person who asked. A list sent with the request is ignored, and one that can't
 * be read stops the check: the starter list in its place would look like theirs.
 */
export function handleAnalysisRequest(request: Request, options?: EndpointOptions): Promise<Response> {
  return handleModelRequest<AnalysisInput>(request, {
    prepare: async (text, { freelanceAgreement }, person) => {
      if (!FREELANCE_ANSWERS.includes(freelanceAgreement as FreelanceAnswer)) return problem(400, "bad-request", MESSAGES["bad-request"]);
      const redLines = await redLinesOf(person).catch(() => null);
      if (!redLines) return problem(503, "red-lines-unavailable", NO_RED_LINES);
      return { text, freelanceAgreement: freelanceAgreement as FreelanceAnswer, redLines };
    },
    run: async (input, model, signal) => {
      const outcome = await analyse(input, model, { signal });
      return outcome.ok ? { ok: true, value: outcome.analysis } : outcome;
    },
    messages: MESSAGES,
  }, options);
}

/** With no accounts there is nowhere to save a list, so the starter one is used and the screens say so. */
async function redLinesOf(person: Person | null): Promise<readonly RedLine[]> {
  return person ? asChecks(await loadRedLines(person.supabase, person.id)) : STARTER_RED_LINES;
}
