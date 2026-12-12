import { createClient, isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import { readAccountMode } from "./account-mode.ts";
import type { Environment, SupabaseSettings } from "./account-mode.ts";

/**
 * `user` is null only on a local copy with no Supabase. `message` is written
 * for the person using Redline and can be shown as it is.
 */
export type AccessDecision =
  | { allowed: true; user: { id: string } | null }
  | { allowed: false; status: 401 | 503; code: RefusalCode; message: string };

export type RefusalCode =
  | "sign-in-required"
  | "session-expired"
  | "accounts-unreachable"
  | "accounts-not-configured"
  | "accounts-misconfigured";

export type TokenCheck =
  | { outcome: "valid"; userId: string }
  | { outcome: "rejected" }
  | { outcome: "unreachable" };

export type TokenVerifier = (token: string) => Promise<TokenCheck>;

const REFUSALS: Record<RefusalCode, { status: 401 | 503; message: string }> = {
  "sign-in-required": { status: 401, message: "Sign in to use Redline." },
  "session-expired": { status: 401, message: "You've been signed out. Sign in again to carry on." },
  "accounts-unreachable": {
    status: 503,
    message: "Redline couldn't check that you're signed in. Wait a minute, then try again.",
  },
  "accounts-not-configured": {
    status: 503,
    message: "Accounts aren't set up on this site yet, so Redline can't read contracts here.",
  },
  "accounts-misconfigured": {
    status: 503,
    message:
      "Accounts aren't set up correctly on this site, so Redline can't read contracts here. Whoever runs the site needs to check its Supabase settings.",
  },
};

/**
 * Decides whether a request may use analysis. Every route that reaches the
 * model calls this first and stops unless `allowed` is true. Server only.
 */
export async function decideAccess(
  request: Request,
  { env = process.env, verifyToken }: { env?: Environment; verifyToken?: TokenVerifier } = {},
): Promise<AccessDecision> {
  const mode = readAccountMode(env);
  if (mode.kind === "local") return { allowed: true, user: null };
  if (mode.kind === "unavailable") {
    return refuse(mode.reason === "misconfigured" ? "accounts-misconfigured" : "accounts-not-configured");
  }

  const token = /^Bearer +(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return refuse("sign-in-required");

  const verify = verifyToken ?? createSupabaseVerifier(mode);
  const check = await verify(token).catch((): TokenCheck => ({ outcome: "unreachable" }));

  switch (check.outcome) {
    case "valid":
      return { allowed: true, user: { id: check.userId } };
    case "rejected":
      return refuse("session-expired");
    case "unreachable":
      return refuse("accounts-unreachable");
  }
}

/**
 * Asks Supabase itself about the token, so a session that was signed out is
 * rejected even though its token has not expired yet.
 */
export function createSupabaseVerifier(
  { url, anonKey }: SupabaseSettings,
  timeoutMs = 5000,
): TokenVerifier {
  return async (token) => {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) }),
      },
    });
    const { data, error } = await supabase.auth.getUser(token);

    if (error) {
      const rejected =
        isAuthSessionMissingError(error) ||
        (isAuthApiError(error) && (error.status === 401 || error.status === 403));
      return { outcome: rejected ? "rejected" : "unreachable" };
    }
    // A reply without a user id is not proof of anything, whatever its status.
    return typeof data.user?.id === "string" && data.user.id
      ? { outcome: "valid", userId: data.user.id }
      : { outcome: "unreachable" };
  };
}

function refuse(code: RefusalCode): AccessDecision {
  return { allowed: false, code, ...REFUSALS[code] };
}
