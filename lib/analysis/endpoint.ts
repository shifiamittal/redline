import { analyse } from "./analyse.ts";
import { handleModelRequest, problem } from "./model-route.ts";
import type { EndpointOptions } from "./model-route.ts";
import { STARTER_RED_LINES } from "./red-lines.ts";
import { FREELANCE_ANSWERS } from "./types.ts";
import type { DocumentInput, FreelanceAnswer } from "./types.ts";

const MESSAGES = {
  "bad-request": "Redline needs your contract's text, and an answer to whether it's a freelance agreement. Fill in both, then try again.",
  "not-connected": "Redline isn't connected to an AI provider yet, so it can't check contracts. Your contract wasn't sent to one.",
  failed: "The AI provider didn't answer, so your contract hasn't been checked. Wait a minute, then try again.",
  "cut-off": "The AI provider stopped partway through, so Redline threw the result away. Try again.",
  malformed: "The AI provider sent back something Redline couldn't use, so your contract hasn't been checked. Try again.",
  unexpected: "Something went wrong, so your contract hasn't been checked. Try again.",
};

export function handleAnalysisRequest(request: Request, options?: EndpointOptions): Promise<Response> {
  return handleModelRequest<DocumentInput>(request, {
    parse: (text, { freelanceAgreement }) =>
      FREELANCE_ANSWERS.includes(freelanceAgreement as FreelanceAnswer)
        ? { text, freelanceAgreement: freelanceAgreement as FreelanceAnswer }
        : problem(400, "bad-request", MESSAGES["bad-request"]),
    run: async (input, model, signal) => {
      const outcome = await analyse({ ...input, redLines: STARTER_RED_LINES }, model, { signal });
      return outcome.ok ? { ok: true, value: outcome.analysis } : outcome;
    },
    messages: MESSAGES,
  }, options);
}
