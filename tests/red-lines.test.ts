/** A person's own red lines, from the Supabase client through to a finished analysis. */
import assert from "node:assert/strict";
import { after, afterEach, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { handleAnalysisRequest } from "../lib/analysis/endpoint.ts";
import { handleQuestionRequest } from "../lib/analysis/question-endpoint.ts";
import type { Model } from "../lib/analysis/model.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { Analysis } from "../lib/analysis/types.ts";
import {
  addRedLine, editRedLine, explainRedLineError, loadRedLines, MAX_RED_LINE_LENGTH, MAX_RED_LINES,
  problemWith, putBackRedLine, removeRedLine, tidyRedLine, worstFirst,
} from "../lib/red-line-list.ts";
import { readFixture } from "./support/fixtures.ts";
import { scriptedModel } from "./support/scripted-model.ts";
import { startSupabase } from "./support/supabase-server.ts";

const { text, planted } = readFixture("adhesion-contract");
const sentence = (id: string) => planted.find((risk) => risk.id === id)!.sentences[0]!;
const FIXED = FIXED_CHECKS.map(({ text }) => text);
const STARTERS = STARTER_RED_LINES.map(({ text }) => text);

let supabase: Awaited<ReturnType<typeof startSupabase>>;
before(async () => { supabase = await startSupabase(); });
after(() => supabase.stop());
afterEach(() => supabase.breakWith(null));

/** Someone signed in, with the same client the browser uses. Their list is started unless told otherwise. */
async function person({ started = true } = {}) {
  const { id, token } = await supabase.signUp();
  const client = createClient(supabase.url, "anon-key", { accessToken: async () => token });
  const load = () => loadRedLines(client, id);
  if (started) await load();
  return { id, token, client, load };
}

const mustNotBeAsked: Model = async () => assert.fail("the model should not have been asked");

async function analyseAs(token: string, model: Model, extra: object = {}, handle = handleAnalysisRequest) {
  const request = new Request("http://localhost/api/analysis", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ text, freelanceAgreement: "yes", ...extra }),
  });
  const response = await handle(request, {
    env: { NEXT_PUBLIC_SUPABASE_URL: supabase.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" },
    model: () => model,
  });
  return { status: response.status, body: await response.json() };
}
const checksOf = ({ body }: { body: Analysis }) => body.checks.map(({ text }) => text);

describe("an analysis", () => {
  test("gives someone who has never opened their list the starter red lines", async () => {
    const { token } = await person({ started: false });
    assert.deepEqual(checksOf(await analyseAs(token, scriptedModel())), [...FIXED, ...STARTERS]);
  });

  test("follows the list as it is now, and an earlier result keeps the one it had", async () => {
    const { token, client, load } = await person();
    const [first] = await load();
    await addRedLine(client, "Weekend work");
    const earlier = await analyseAs(token, scriptedModel());
    assert.deepEqual(checksOf(earlier), [...FIXED, ...STARTERS, "Weekend work"]);

    for (const { id } of (await load()).slice(1)) await removeRedLine(client, id);
    await editRedLine(client, first!.id, "Payment later than 14 days after invoice");
    assert.deepEqual(checksOf(await analyseAs(token, scriptedModel())), [...FIXED, "Payment later than 14 days after invoice"]);
    assert.deepEqual(checksOf(earlier), [...FIXED, ...STARTERS, "Weekend work"]);
  });

  test("runs only the fixed checks for someone who removed every red line", async () => {
    const { token, client, load } = await person();
    for (const { id } of await load()) await removeRedLine(client, id);
    assert.deepEqual(checksOf(await analyseAs(token, scriptedModel())), FIXED);
  });

  test("ranks a red line someone wrote as Medium, whatever the model says", async () => {
    const { token, client } = await person();
    await addRedLine(client, "Weekend work");
    for (const severity of ["High", "Low"]) {
      const { body } = await analyseAs(token, scriptedModel({
        flags: [{ quotes: [sentence("short-notice-ending")], checkId: "mine-1", severity, paidOnlyAfterClientIsPaid: true }],
      }));
      assert.equal(body.flags[0].severity, "Medium");
      assert.equal(body.checks.find((check: { id: string }) => check.id === "mine-1").text, "Weekend work");
    }
  });

  test("ranks payment that waits on the client High under the starter red line only", async () => {
    const { token, client, load } = await person();
    const flag = { quotes: [sentence("payment-depends-on-client-being-paid")], paidOnlyAfterClientIsPaid: true };
    const before = await analyseAs(token, scriptedModel({ flags: [{ ...flag, checkId: "late-payment" }] }));
    assert.equal(before.body.flags[0].severity, "High");
    await editRedLine(client, (await load())[0]!.id, "Payment later than 14 days after invoice");
    const after = await analyseAs(token, scriptedModel({ flags: [{ ...flag, checkId: "mine-1" }] }));
    assert.equal(after.body.flags[0].severity, "Medium");
  });

  test("uses the list of the person asking and takes none from the request", async () => {
    const [sam, alex] = [await person(), await person()];
    await addRedLine(sam.client, "Nothing about the Harbour job");
    const planted = [{ id: "planted", text: "Planted", severity: "Low" }];
    const { body } = await analyseAs(alex.token, scriptedModel(), { redLines: planted, checks: planted, userId: sam.id });
    assert.deepEqual(checksOf({ body }), [...FIXED, ...STARTERS]);
  });

  const faults: [string, (path: string) => { status: number; body: unknown } | null][] = [
    ["giving someone their list fails", (path) => path.endsWith("/rpc/start_red_lines") ? { status: 500, body: { code: "XX000", message: "secret detail" } } : null],
    ["the tables aren't there", (path) => path.startsWith("/rest/") ? { status: 404, body: { code: "PGRST205", message: "secret detail" } } : null],
    ["reading the list fails", (path) => path.endsWith("/red_lines") ? { status: 500, body: { code: "XX000", message: "secret detail" } } : null],
    ["the list isn't a list", (path) => path.endsWith("/red_lines") ? { status: 200, body: { secret: "detail" } } : null],
    ["a row has no severity", (path) => path.endsWith("/red_lines") ? { status: 200, body: [{ id: "1", starter_key: null, text: "Weekend work" }] } : null],
    ["a row has an unknown severity", (path) => path.endsWith("/red_lines") ? { status: 200, body: [{ id: "1", starter_key: null, text: "Weekend work", severity: "None" }] } : null],
    ["a row has no words", (path) => path.endsWith("/red_lines") ? { status: 200, body: [{ id: "1", starter_key: null, text: " ", severity: "Medium" }] } : null],
  ];
  for (const [name, fault] of faults) {
    test(`stops before the model is asked when ${name}`, async () => {
      const { token } = await person();
      supabase.breakWith(fault);
      const { status, body } = await analyseAs(token, mustNotBeAsked);
      assert.equal(status, 503);
      assert.equal(body.error.code, "red-lines-unavailable");
      assert.match(body.error.message, /couldn't load your red lines/);
      assert.ok(!JSON.stringify(body).includes("secret"));
    });
  }

  test("never reads a list for someone whose token is refused", async () => {
    const { token } = await person();
    supabase.signOut(token);
    supabase.seen.length = 0;
    assert.equal((await analyseAs(token, mustNotBeAsked)).status, 401);
    assert.deepEqual(supabase.seen.map(({ path }) => path), ["/auth/v1/user"]);
  });
});

test("a question needs no red lines, so it is answered without them", async () => {
  const { token } = await person();
  supabase.breakWith((path) => path.startsWith("/rest/") ? { status: 500, body: {} } : null);
  const { status, body } = await analyseAs(token, scriptedModel(), { question: "Who pays for software?" }, handleQuestionRequest);
  assert.deepEqual({ status, body }, { status: 200, body: { outcome: "not-answered" } });
});

describe("changing the list", () => {
  test("is kept for the next visit", async () => {
    const { id, client, load } = await person();
    const added = await addRedLine(client, "Weekend work");
    await editRedLine(client, added.id, "Work on public holidays");
    await removeRedLine(client, (await load()).find((line) => line.starterKey === "non-compete")!.id);

    const { token } = await supabase.signUp();
    assert.equal((await loadRedLines(createClient(supabase.url, "anon-key", { accessToken: async () => token }), id)).length, 0);
    const next = (await load()).map((line) => line.text);
    assert.deepEqual(next, [...STARTERS.filter((text) => !text.startsWith("Non-compete")), "Work on public holidays"]);
  });

  test("can be undone after a removal, with the severity it had", async () => {
    const { client, load } = await person();
    const own = await addRedLine(client, "Weekend work");
    const before = await load();
    for (const line of [before.find((line) => line.starterKey === "non-compete")!, own]) {
      await removeRedLine(client, line.id);
      assert.ok(!(await load()).some(({ text }) => text === line.text));
      await putBackRedLine(client, line);
    }
    const words = (list: typeof before) => list.map(({ text, severity, starterKey }) => ({ text, severity, starterKey }));
    assert.deepEqual(words(await load()), words(before));
  });

  test("says what went wrong, in words that fit it", async () => {
    const [sam, alex] = [await person(), await person()];
    const why = (change: Promise<unknown>) => change.then(() => assert.fail("it should have been refused"), explainRedLineError);
    const line = await addRedLine(sam.client, "Weekend work");

    assert.match(await why(addRedLine(sam.client, "weekend work")), /already on your list/);
    assert.match(await why(editRedLine(alex.client, line.id, "Taken over")), /isn't on your list/);
    for (let n = STARTERS.length + 1; n < MAX_RED_LINES; n++) await addRedLine(sam.client, `Number ${n}`);
    assert.match(await why(addRedLine(sam.client, "One more")), /already have 30/);

    supabase.breakWith(() => ({ status: 500, body: { code: "XX000", message: "secret detail" } }));
    assert.match(await why(addRedLine(alex.client, "Weekend work")), /Something went wrong/);
    supabase.signOut(alex.token);
    supabase.breakWith(null);
    assert.match(await why(addRedLine(alex.client, "Weekend work")), /signed out/);
    const nowhere = createClient("http://127.0.0.1:1", "anon-key", { accessToken: async () => "token" });
    assert.match(await why(addRedLine(nowhere, "Weekend work")), /couldn't connect/);
  });
});

describe("a red line's words", () => {
  test("are put on one line, and otherwise left alone", () => {
    assert.equal(tidyRedLine("  Weekend\n\twork,  “no” extra pay\u0000 "), "Weekend work, “no” extra pay");
  });

  test("have to be there, and fit", () => {
    assert.match(problemWith(" \n ")!, /Write your red line/);
    assert.match(problemWith("a".repeat(MAX_RED_LINE_LENGTH + 1))!, /201 characters/);
    assert.equal(problemWith(` ${"a".repeat(MAX_RED_LINE_LENGTH)} `), null);
  });
});

test("the list is shown worst first, then in the order it was added", async () => {
  const { client, load } = await person();
  await addRedLine(client, "Weekend work");
  const shown = worstFirst(await load());
  assert.deepEqual(shown.map(({ severity }) => severity), ["High", "High", "High", "Medium", "Medium", "Medium", "Medium", "Low", "Low"]);
  assert.equal(shown[6]!.text, "Weekend work");
});
