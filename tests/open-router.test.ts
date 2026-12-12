import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingHttpHeaders, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { connectModel } from "../lib/analysis/model.ts";
import type { ModelRequest } from "../lib/analysis/model.ts";
import { readFixture } from "./support/fixtures.ts";
import { flagsText, offersText, pointsText } from "./support/scripted-model.ts";

const KEY = "sk-or-invented-key-for-tests";
const ENV = { OPENROUTER_API_KEY: KEY, OPENROUTER_MODEL: "invented/model-from-env" };
const { text, planted } = readFixture("adhesion-contract");
const SENTENCE = planted[0]!.sentences[0]!;

const REQUEST: ModelRequest = {
  messages: [{ role: "system", content: "Read it." }, { role: "user", content: SENTENCE }],
  schema: { name: "contract_risks", schema: { type: "object", properties: {} } },
};

const completion = (choice: object, rest: object = {}) =>
  ({ choices: [{ finish_reason: "stop", message: { content: "{}" }, ...choice }], ...rest });

/** A local server standing in for OpenRouter, so the real client runs over a real connection. */
let received: { headers: IncomingHttpHeaders; body: any }[];
let answer: (response: ServerResponse) => void;
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  received.push({ headers: request.headers, body: JSON.parse(body) });
  answer(response);
});
let url: string;

beforeEach(async () => {
  received = [];
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/chat`;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const answering = (status: number, body: unknown) => {
  answer = (response) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  };
};
const connect = (timeoutMs = 5000) => connectModel(ENV, { url, timeoutMs })!;

async function failureOf(attempt: Promise<unknown>): Promise<Error> {
  const error = await attempt.then(() => assert.fail("it should have failed"), (reason: Error) => reason);
  const everything = `${error.stack} ${JSON.stringify(error)} ${String(error.cause)}`;
  assert.ok(!everything.includes(KEY), "the key is in the error");
  assert.ok(!everything.includes(SENTENCE.slice(0, 20)), "the document is in the error");
  return error;
}

describe("connecting a model", () => {
  for (const [name, env] of Object.entries({
    "nothing is set": {},
    "only the key is set": { OPENROUTER_API_KEY: KEY },
    "only the model is set": { OPENROUTER_MODEL: "invented/model" },
    "the model is blank": { OPENROUTER_API_KEY: KEY, OPENROUTER_MODEL: " " },
  })) {
    test(`gives none when ${name}`, () => assert.equal(connectModel(env), null));
  }
});

describe("what is sent to OpenRouter", () => {
  test("carries the pinned provider, the privacy settings, the effort, the schema and the model from the environment", async () => {
    answering(200, completion({}));
    await connect()(REQUEST);
    const { body } = received[0]!;
    assert.equal(body.model, "invented/model-from-env");
    assert.deepEqual(body.provider, {
      order: ["fireworks"],
      allow_fallbacks: false,
      require_parameters: true,
      data_collection: "deny",
      zdr: true,
    });
    assert.equal(body.reasoning.effort, "low");
    assert.deepEqual(body.response_format, {
      type: "json_schema",
      json_schema: { name: "contract_risks", strict: true, schema: REQUEST.schema.schema },
    });
    assert.deepEqual(body.messages, REQUEST.messages);
    assert.ok(body.max_tokens > 0);
  });

  test("names nobody", async () => {
    answering(200, completion({}));
    await connect()(REQUEST);
    const { authorization, ...headers } = received[0]!.headers;
    assert.equal(authorization, `Bearer ${KEY}`);
    const known = ["accept", "accept-encoding", "accept-language", "connection", "content-length", "content-type", "host", "sec-fetch-mode", "user-agent"];
    assert.deepEqual(Object.keys(headers).filter((name) => !known.includes(name)), []);
    assert.equal(headers["user-agent"], "node");
    assert.equal(received[0]!.body.user, undefined);
  });
});

describe("what comes back", () => {
  test("is the answer, why it stopped and what it took", async () => {
    answering(200, completion({ message: { content: "{\"a\":1}" } }, {
      provider: "Fireworks",
      usage: { prompt_tokens: 10, completion_tokens: 20, completion_tokens_details: { reasoning_tokens: 5 }, cost: 0.001 },
    }));
    assert.deepEqual(await connect()(REQUEST), {
      text: "{\"a\":1}",
      finishReason: "stop",
      usage: { provider: "Fireworks", inputTokens: 10, outputTokens: 20, reasoningTokens: 5, cost: 0.001 },
    });
  });

  test("becomes flags, counter-offers and a summary when it goes through the analysis", async () => {
    const replies: Record<string, string> = {
      contract_risks: flagsText({ quotes: [SENTENCE] }),
      contract_summary: pointsText({ quotes: [SENTENCE] }),
      counter_offers: offersText({ flag: 1, wording: "New wording." }),
    };
    answer = (response) => {
      const asked = received.at(-1)!.body.response_format.json_schema.name;
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(completion({ message: { content: replies[asked] } })));
    };
    const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: [] }, connect());
    assert.ok(outcome.ok);
    assert.equal(outcome.analysis.flags[0]?.sources[0]?.text, SENTENCE);
    assert.equal(outcome.analysis.flags[0]?.counterOffer, "New wording.");
    assert.equal(outcome.analysis.summary.points[0]?.sources[0]?.text, SENTENCE);
  });

  test("is an error to the analysis when it ran out of room", async () => {
    answering(200, completion({ finish_reason: "length", message: { content: null } }));
    assert.deepEqual(await analyse({ text, freelanceAgreement: "yes", redLines: [] }, connect()), { ok: false, reason: "cut-off" });
  });
});

describe("a failure is never a result, and repeats neither the key nor the document", () => {
  // Providers do repeat what they were sent, so every body here does.
  const echo = { code: 400, message: `Bad input: ${SENTENCE} ${KEY}` };
  const cases: [string, number, unknown][] = [
    ["a refused request", 400, { error: echo }],
    ["a wrong key", 401, { error: echo }],
    ["no credit", 402, { error: echo }],
    ["too many requests", 429, { error: echo }],
    ["no provider that meets the settings", 404, { error: echo }],
    ["a server error that isn't JSON", 502, `<h1>${SENTENCE}</h1>`],
    ["an error inside a 200 reply", 200, { error: echo }],
    ["an error beside a partial answer", 200, completion({ error: echo })],
    ["no choices", 200, {}],
    ["an empty list of choices", 200, { choices: [] }],
    ["null", 200, "null"],
    ["a reply that isn't JSON", 200, `${SENTENCE} ${KEY}`],
    ["half a reply", 200, JSON.stringify(completion({ message: { content: SENTENCE } })).slice(0, -5)],
  ];
  for (const [name, status, body] of cases) {
    test(name, async () => {
      answering(status, body);
      await failureOf(connect()(REQUEST));
      assert.deepEqual(await analyse({ text, freelanceAgreement: "yes", redLines: [] }, connect()), { ok: false, reason: "failed" });
    });
  }

  test("a redirect, which is not followed", async () => {
    answer = (response) => response.writeHead(307, { location: url }).end();
    await failureOf(connect()(REQUEST));
    assert.equal(received.length, 1);
  });

  test("a dropped connection", async () => {
    answer = (response) => response.destroy();
    await failureOf(connect()(REQUEST));
  });

  test("a key that can't be put in a header", async () => {
    const broken = connectModel({ ...ENV, OPENROUTER_API_KEY: `${KEY}\n${KEY}` }, { url })!;
    await failureOf(broken(REQUEST));
    assert.equal(received.length, 0);
  });
});

describe("waiting", () => {
  test("ends when no answer comes", async () => {
    answer = () => {};
    const error = await failureOf(connect(100)(REQUEST));
    assert.match(error.message, /longer than 0\.1 seconds/);
  });

  test("ends when an answer starts and never finishes", async () => {
    answer = (response) => void response.writeHead(200, { "content-type": "application/json" }).write('{"choices":');
    const error = await failureOf(connect(200)(REQUEST));
    assert.match(error.message, /longer than/);
  });

  test("ends at once when the person stops it, and hangs up on OpenRouter", async () => {
    const stop = new AbortController();
    let hungUp: Promise<unknown> | undefined;
    answer = (response) => {
      hungUp = once(response, "close");
      stop.abort();
    };
    const error = await failureOf(connect()({ ...REQUEST, signal: stop.signal }));
    assert.match(error.message, /stopped/);
    await hungUp;
  });
});
