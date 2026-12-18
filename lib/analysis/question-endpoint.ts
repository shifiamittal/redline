import { answerQuestion } from "./answer.ts";
import { handleModelRequest, problem } from "./model-route.ts";
import type { EndpointOptions } from "./model-route.ts";
import { MAX_QUESTION_LENGTH, QUESTION_TOO_LONG } from "./types.ts";
import type { QuestionInput } from "./types.ts";

const MESSAGES = {
  "bad-request": "Redline needs a question and your contract's text. Type a question, then try again.",
  "not-connected": "Redline isn't connected to an AI provider yet, so it can't answer questions. Your question wasn't sent to one.",
  failed: "The AI provider didn't reply, so your question hasn't been answered. Wait a minute, then ask again.",
  "cut-off": "The AI provider stopped partway through its answer, so Redline threw it away. Ask again.",
  malformed: "The AI provider sent back something Redline couldn't use, so your question hasn't been answered. Ask again.",
  unexpected: "Something went wrong, so your question hasn't been answered. Ask again.",
};

/** Answers a request to answer one question about a document. */
export function handleQuestionRequest(request: Request, options?: EndpointOptions): Promise<Response> {
  return handleModelRequest<QuestionInput>(request, {
    prepare: (text, { question }) => {
      if (typeof question !== "string" || !question.trim()) return problem(400, "bad-request", MESSAGES["bad-request"]);
      if (question.length > MAX_QUESTION_LENGTH) return problem(413, "question-too-long", QUESTION_TOO_LONG);
      return { text, question };
    },
    run: async (input, model, signal) => {
      const outcome = await answerQuestion(input, model, { signal });
      return outcome.ok ? { ok: true, value: outcome.answer } : outcome;
    },
    messages: MESSAGES,
  }, options);
}
