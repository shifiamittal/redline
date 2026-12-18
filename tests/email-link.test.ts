import assert from "node:assert/strict";
import { after, test } from "node:test";
import { getBrowserClient } from "../lib/browser-auth.ts";
import { readEmailLink } from "../lib/email-link.ts";
import { renderConfirmLink, wordsIn } from "./support/render.ts";

/** A pretend browser, signed in as one person, that has just opened a link holding somebody else's session. */
const now = Math.floor(Date.now() / 1000);
const tokenFor = (id: string) => [{ alg: "HS256", typ: "JWT" }, { sub: id, exp: now + 3600 }, "signature"]
  .map((part) => Buffer.from(typeof part === "string" ? part : JSON.stringify(part)).toString("base64url")).join(".");
const userOf = (id: string) => ({ id, aud: "authenticated", email: `${id}@example.com` });
const linkFrom = (id: string) =>
  `#access_token=${tokenFor(id)}&refresh_token=refresh-${id}&expires_in=3600&expires_at=${now + 3600}&token_type=bearer&type=signup`;

const saved = new Map([["sb-project-auth-token", JSON.stringify({
  access_token: tokenFor("reader"), refresh_token: "refresh-reader", token_type: "bearer", expires_in: 3600, expires_at: now + 3600, user: userOf("reader"),
})]]);
const location = new URL(`https://redline.example/app${linkFrom("stranger")}`);
Object.assign(globalThis, {
  window: globalThis,
  location,
  document: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
  localStorage: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  },
  addEventListener() {},
  removeEventListener() {},
  // Node's own would keep the test running.
  BroadcastChannel: undefined,
  /** Stands in for Supabase, which says whose token it was sent. */
  fetch: async (_url: unknown, init: RequestInit) => {
    const [, payload] = new Headers(init.headers).get("authorization")!.split(".");
    const id = JSON.parse(Buffer.from(payload!, "base64url").toString()).sub;
    return id === "ended"
      ? Response.json({ code: "session_not_found", message: "Session not found" }, { status: 403, headers: { "x-supabase-api-version": "2024-01-01" } })
      : Response.json(userOf(id));
  },
});

const settings = { url: "https://project.supabase.co", anonKey: "anon" };
const supabase = getBrowserClient(settings);
const signedInAs = async () => (await supabase.auth.getSession()).data.session?.user.id;

after(() => supabase.auth.stopAutoRefresh());

test("opening a link never changes who is signed in", async () => {
  const { error } = await supabase.auth.initialize();
  assert.equal(error, null);
  assert.equal(await signedInAs(), "reader");
});

test("a link says whose account it is, and leaves the decision to the person", async () => {
  const link = await readEmailLink(settings, linkFrom("stranger"));
  assert.ok(link && "tokens" in link);
  assert.equal(link.email, "stranger@example.com");
  assert.equal(await signedInAs(), "reader");
});

test("a link that has stopped working is refused, and doesn't sign the person out", async () => {
  for (const hash of [linkFrom("ended"), "#access_token=half-a-link", "#error=access_denied&error_code=otp_expired"]) {
    const link = await readEmailLink(settings, hash);
    assert.ok(link && "kind" in link);
    assert.equal(link.kind, "bad-link");
    assert.equal(await signedInAs(), "reader");
  }
});

test("an ordinary address isn't a link from an email", async () => {
  for (const hash of ["", "#how"]) assert.equal(await readEmailLink(settings, hash), null);
});

test("the question names the link's account, and the one it would replace", () => {
  const offer = { email: "stranger@example.com", tokens: { access_token: "", refresh_token: "" } };
  const words = (account: Parameters<typeof renderConfirmLink>[0]["account"]) => wordsIn(renderConfirmLink({ offer, account, onClose() {} }));
  const signedOut = words({ status: "signed-out", supabase, linkProblem: null });
  assert.ok(signedOut.includes("The link you opened is for stranger@example.com."));
  assert.ok(!signedOut.includes("switch accounts"));
  const signedIn = words({ status: "signed-in", supabase, linkProblem: null, userId: "reader", email: "reader@example.com" });
  assert.ok(signedIn.includes("You're signed in as reader@example.com now. If you continue, you'll switch accounts."));
});

test("agreeing to a link signs the person in to its account", async () => {
  const link = await readEmailLink(settings, linkFrom("stranger"));
  assert.ok(link && "tokens" in link);
  const { error } = await supabase.auth.setSession(link.tokens);
  assert.equal(error, null);
  assert.equal(await signedInAs(), "stranger");
});
