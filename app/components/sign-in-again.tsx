import type { SupabaseClient } from "@supabase/supabase-js";

/** Clears this browser's dead session. The frame then goes to sign-in. */
export function SignInAgain({ supabase }: { supabase: SupabaseClient }) {
  return (
    <button type="button" className="button button-secondary" onClick={() => void supabase.auth.signOut({ scope: "local" })}>
      Sign in again
    </button>
  );
}
