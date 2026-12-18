import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseSettings } from "./account-mode.ts";

let client: SupabaseClient | undefined;

/**
 * The browser's one Supabase client. Two would compete over the same saved
 * session. Links in emails return the session in the address itself (the
 * implicit flow), so a link asked for on a laptop still works on a phone. It
 * must never sign anyone in by itself: see `readEmailLink`.
 */
export function getBrowserClient({ url, anonKey }: SupabaseSettings): SupabaseClient {
  client ??= createClient(url, anonKey, { auth: { flowType: "implicit", detectSessionInUrl: false } });
  return client;
}
