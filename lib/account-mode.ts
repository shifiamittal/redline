export type Environment = Readonly<Record<string, string | undefined>>;

export type SupabaseSettings = { url: string; anonKey: string };

/** How this copy of Redline handles accounts. The one place the variables are read. */
export type AccountMode =
  | ({ kind: "accounts" } & SupabaseSettings)
  /** No Supabase, running on someone's own computer: usable without an account. */
  | { kind: "local" }
  /** Nobody can be signed in and nobody is let through. */
  | { kind: "unavailable"; reason: "not-configured" | "misconfigured" };

export function readAccountMode(env: Environment): AccountMode {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  if (!url && !anonKey) {
    return env.VERCEL ? { kind: "unavailable", reason: "not-configured" } : { kind: "local" };
  }
  if (!anonKey || !isWebAddress(url)) {
    return { kind: "unavailable", reason: "misconfigured" };
  }
  return { kind: "accounts", url, anonKey };
}

function isWebAddress(value: string): boolean {
  if (!URL.canParse(value)) return false;
  return ["http:", "https:"].includes(new URL(value).protocol);
}
