import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { TestContext } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { explainAuthError, explainLinkError } from "../lib/auth-messages.ts";
import { startAuthServer } from "./support/auth-server.ts";
import type { Reply } from "./support/auth-server.ts";

function clientFor(url: string) {
  return createClient(url, "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function clientAnswering(t: TestContext, reply: Reply) {
  const server = await startAuthServer(() => reply);
  t.after(() => server.stop());
  return clientFor(server.url);
}

const credentials = { email: "sam@example.com", password: "correct horse" };

async function signInMessage(t: TestContext, reply: Reply) {
  const client = await clientAnswering(t, reply);
  const { error } = await client.auth.signInWithPassword(credentials);
  return explainAuthError(error);
}

async function signUpMessage(t: TestContext, reply: Reply) {
  const client = await clientAnswering(t, reply);
  const { error } = await client.auth.signUp(credentials);
  return explainAuthError(error);
}

describe("what someone is told when Supabase refuses", () => {
  test("a wrong password does not say which half was wrong", async (t) => {
    const problem = await signInMessage(t, {
      status: 400,
      body: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" },
    });
    assert.equal(problem.kind, "wrong-credentials");
    assert.match(problem.message, /email and password/i);
  });

  test("an unconfirmed email is told to open the link", async (t) => {
    const problem = await signInMessage(t, {
      status: 400,
      body: { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" },
    });
    assert.equal(problem.kind, "unconfirmed-email");
    assert.match(problem.message, /link/i);
  });

  const weakReasons: [string[], RegExp][] = [
    [["length"], /longer/i],
    [["characters"], /mix/i],
    [["pwned"], /leak/i],
    [[], /stronger/i],
  ];
  for (const [reasons, expected] of weakReasons) {
    test(`a weak password (${reasons.join() || "no reason given"}) says what to change`, async (t) => {
      const problem = await signUpMessage(t, {
        status: 422,
        body: { code: 422, error_code: "weak_password", msg: "Weak", weak_password: { reasons } },
      });
      assert.equal(problem.kind, "weak-password");
      assert.match(problem.message, expected);
    });
  }

  test("an email that already has an account is not confirmed to exist", async (t) => {
    const problem = await signUpMessage(t, {
      status: 422,
      body: { code: 422, error_code: "user_already_exists", msg: "User already registered" },
    });
    assert.doesNotMatch(problem.message, /already registered|already exists|is taken/i);
    assert.match(problem.message, /if you already have an account/i);
  });

  test("no connection is described as a connection problem", async () => {
    const server = await startAuthServer(() => "hang");
    await server.stop();
    const { error } = await clientFor(server.url).auth.signInWithPassword(credentials);
    const problem = explainAuthError(error);
    assert.equal(problem.kind, "network");
    assert.match(problem.message, /connection/i);
  });

  test("a Supabase outage is not blamed on the password", async (t) => {
    const problem = await signInMessage(t, { status: 503, body: { msg: "unavailable" } });
    assert.equal(problem.kind, "service");
    assert.doesNotMatch(problem.message, /password/i);
  });

  test("a rate limit says to wait", async (t) => {
    const problem = await signInMessage(t, {
      status: 429,
      body: { code: 429, error_code: "over_request_rate_limit", msg: "Too many" },
    });
    assert.equal(problem.kind, "rate-limit");
    assert.match(problem.message, /wait/i);
  });

  test("an unknown error never shows Supabase's own text", async (t) => {
    const problem = await signInMessage(t, {
      status: 400,
      body: { code: 400, error_code: "something_new", msg: "internal detail xyz" },
    });
    assert.equal(problem.kind, "unknown");
    assert.doesNotMatch(problem.message, /xyz/);
  });
});

describe("what someone is told when a link from an email fails", () => {
  async function linkProblem(t: TestContext, reply: Reply) {
    const client = await clientAnswering(t, reply);
    const { error } = await client.auth.getUser("token-from-the-link");
    return explainLinkError(error);
  }

  test("a link Supabase rejects is described as a bad link", async (t) => {
    const problem = await linkProblem(t, {
      status: 403,
      body: { code: 403, error_code: "bad_jwt", msg: "invalid JWT" },
    });
    assert.equal(problem.kind, "bad-link");
  });

  test("an outage does not blame the link, which may still work", async (t) => {
    const problem = await linkProblem(t, { status: 503, body: { msg: "unavailable" } });
    assert.equal(problem.kind, "service");
    assert.doesNotMatch(problem.message, /link/i);
  });
});
