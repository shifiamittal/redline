import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { TestContext } from "node:test";
import { createSupabaseVerifier, decideAccess } from "../lib/access.ts";
import type { TokenVerifier } from "../lib/access.ts";
import { startAuthServer } from "./support/auth-server.ts";
import type { Reply } from "./support/auth-server.ts";

const USER_ID = "7c1d9d5e-6a53-4d0e-9a35-0d6a7c0b1f11";

const configured = {
  NEXT_PUBLIC_SUPABASE_URL: "https://project.example",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

function request(authorization?: string) {
  return new Request("http://localhost/api/analysis", {
    method: "POST",
    headers: authorization === undefined ? {} : { authorization },
  });
}

/** For cases that must be settled before any token is looked at. */
const mustNotBeCalled: TokenVerifier = async () => {
  throw new Error("the verifier should not have been called");
};

describe("without Supabase", () => {
  test("a local copy is allowed with no user", async () => {
    const decision = await decideAccess(request(), { env: {}, verifyToken: mustNotBeCalled });
    assert.deepEqual(decision, { allowed: true, user: null });
  });

  test("blank variables, as in a copied .env.example, count as absent", async () => {
    const env = { NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "  " };
    const decision = await decideAccess(request(), { env, verifyToken: mustNotBeCalled });
    assert.deepEqual(decision, { allowed: true, user: null });
  });

  test("Vercel is refused, even with a token", async () => {
    const decision = await decideAccess(request("Bearer anything"), {
      env: { VERCEL: "1" },
      verifyToken: mustNotBeCalled,
    });
    assert.ok(!decision.allowed);
    assert.equal(decision.status, 503);
    assert.equal(decision.code, "accounts-not-configured");
    assert.match(decision.message, /accounts aren't set up/i);
  });
});

describe("with Supabase half set up", () => {
  const cases: Record<string, Record<string, string>> = {
    "only the address": { NEXT_PUBLIC_SUPABASE_URL: "https://project.example" },
    "only the key": { NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" },
    "an address that is not a URL": { ...configured, NEXT_PUBLIC_SUPABASE_URL: "project.example" },
    "an address that is not http": { ...configured, NEXT_PUBLIC_SUPABASE_URL: "ftp://project.example" },
  };
  for (const [name, env] of Object.entries(cases)) {
    for (const place of [{}, { VERCEL: "1" }]) {
      test(`${name} is refused ${"VERCEL" in place ? "on Vercel" : "locally"}`, async () => {
        const decision = await decideAccess(request("Bearer anything"), {
          env: { ...env, ...place },
          verifyToken: mustNotBeCalled,
        });
        assert.ok(!decision.allowed);
        assert.equal(decision.status, 503);
        assert.equal(decision.code, "accounts-misconfigured");
      });
    }
  }
});

describe("with Supabase configured", () => {
  for (const header of [undefined, "", "Bearer", "Bearer ", "Basic abc", "abc", "Bearer a b"]) {
    test(`authorization ${JSON.stringify(header)} is asked to sign in`, async () => {
      const decision = await decideAccess(request(header), {
        env: configured,
        verifyToken: mustNotBeCalled,
      });
      assert.ok(!decision.allowed);
      assert.equal(decision.status, 401);
      assert.equal(decision.code, "sign-in-required");
    });
  }

  test("a verifier that throws is a refusal", async () => {
    const decision = await decideAccess(request("Bearer token"), {
      env: configured,
      verifyToken: async () => {
        throw new Error("boom");
      },
    });
    assert.ok(!decision.allowed);
    assert.equal(decision.status, 503);
    assert.equal(decision.code, "accounts-unreachable");
  });
});

describe("checking a token with Supabase over HTTP", () => {
  const rejectedToken: Reply = {
    status: 403,
    body: { code: 403, error_code: "bad_jwt", msg: "invalid JWT" },
  };

  async function decideAgainst(t: TestContext, reply: Reply, token = "good-token") {
    const server = await startAuthServer((incoming) => {
      const isUserLookup = incoming.method === "GET" && incoming.url === "/auth/v1/user";
      const hasKey = incoming.headers.apikey === "anon-key";
      if (!isUserLookup || !hasKey) return { status: 404, body: {} };
      return incoming.headers.authorization === "Bearer good-token" ? reply : rejectedToken;
    });
    t.after(() => server.stop());
    const env = { ...configured, NEXT_PUBLIC_SUPABASE_URL: server.url };
    return decideAccess(request(`Bearer ${token}`), { env });
  }

  const accepted: Reply = {
    status: 200,
    body: { id: USER_ID, aud: "authenticated", email: "sam@example.com" },
  };

  test("a token Supabase accepts is allowed as that user", async (t) => {
    assert.deepEqual(await decideAgainst(t, accepted), { allowed: true, user: { id: USER_ID } });
  });

  test("a token Supabase rejects is asked to sign in again", async (t) => {
    const decision = await decideAgainst(t, accepted, "forged-token");
    assert.ok(!decision.allowed);
    assert.equal(decision.status, 401);
    assert.equal(decision.code, "session-expired");
  });

  test("a token whose session was signed out is asked to sign in again", async (t) => {
    const decision = await decideAgainst(t, {
      status: 403,
      body: { code: 403, error_code: "session_not_found", msg: "Session not found" },
    });
    assert.ok(!decision.allowed);
    assert.equal(decision.status, 401);
    assert.equal(decision.code, "session-expired");
  });

  const outages: Record<string, Reply> = {
    "a 503": { status: 503, body: { msg: "unavailable" } },
    "a 500": { status: 500, body: { msg: "error" } },
    "a rate limit": { status: 429, body: { error_code: "over_request_rate_limit", msg: "slow down" } },
    "a reply with no user in it": { status: 200, body: {} },
    "a reply that is not JSON": { status: 200, body: "<html>maintenance</html>" },
  };
  for (const [name, reply] of Object.entries(outages)) {
    test(`${name} is a refusal, not a pass`, async (t) => {
      const decision = await decideAgainst(t, reply);
      assert.ok(!decision.allowed);
      assert.equal(decision.status, 503);
      assert.equal(decision.code, "accounts-unreachable");
    });
  }

  test("Supabase being unreachable is a refusal", async () => {
    const server = await startAuthServer(() => accepted);
    await server.stop();
    const decision = await decideAccess(request("Bearer good-token"), {
      env: { ...configured, NEXT_PUBLIC_SUPABASE_URL: server.url },
    });
    assert.ok(!decision.allowed);
    assert.equal(decision.code, "accounts-unreachable");
  });

  test("Supabase never answering is a refusal", async (t) => {
    const server = await startAuthServer(() => "hang");
    t.after(() => server.stop());
    const decision = await decideAccess(request("Bearer good-token"), {
      env: configured,
      verifyToken: createSupabaseVerifier({ url: server.url, anonKey: "anon-key" }, 100),
    });
    assert.ok(!decision.allowed);
    assert.equal(decision.code, "accounts-unreachable");
  });
});
