import { createClient } from "@supabase/supabase-js";
import type { SupabaseSettings } from "./account-mode.ts";
import { explainLinkError } from "./auth-messages.ts";
import type { AuthProblem } from "./auth-messages.ts";

/** A working link, and whose account it opens. Nobody is signed in to it yet. */
export type LinkOffer = { email: string | null; tokens: { access_token: string; refresh_token: string } };

/**
 * Reads a link from an email out of the part of the address after "#", or gives
 * null if there isn't one. Anyone can make a link to their own account, so this
 * only says whose it is. Signing in to it is for the person to decide.
 */
export async function readEmailLink(settings: SupabaseSettings, hash: string): Promise<LinkOffer | AuthProblem | null> {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token && !["error", "error_code", "error_description"].some((name) => params.has(name))) return null;
  if (!access_token || !refresh_token) return explainLinkError(null);

  // A client of its own that saves nothing, because the main one signs the person out if the link's session has ended.
  const { auth } = createClient(settings.url, settings.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "email-link" },
  });
  const { data, error } = await auth.getUser(access_token);
  return error ? explainLinkError(error) : { email: data.user.email ?? null, tokens: { access_token, refresh_token } };
}
