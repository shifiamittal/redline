"use client";

import { createContext, use, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountMode, SupabaseSettings } from "../../lib/account-mode.ts";
import type { AuthProblem } from "../../lib/auth-messages.ts";
import { getBrowserClient } from "../../lib/browser-auth.ts";
import { readEmailLink } from "../../lib/email-link.ts";
import type { LinkOffer } from "../../lib/email-link.ts";
import { ConfirmLink } from "./confirm-link.tsx";

/**
 * What the browser knows about the person. It decides which screen to show and
 * protects nothing: the server check and row-level security do that.
 */
export type Account =
  | { status: "loading" }
  | { status: "signed-out"; supabase: SupabaseClient; linkProblem: AuthProblem | null }
  | {
      status: "signed-in";
      supabase: SupabaseClient;
      userId: string;
      email: string | null;
      linkProblem: AuthProblem | null;
    }
  /** A local copy with no Supabase: usable, but nothing can be saved. */
  | { status: "local" }
  | { status: "unavailable" };

const AccountContext = createContext<Account>({ status: "loading" });

export function useAccount(): Account {
  return use(AccountContext);
}

/** What the server asks for, or null on a local copy with no accounts. */
export async function getAccessToken(account: Account): Promise<string | null> {
  if (account.status !== "signed-in") return null;
  const { data } = await account.supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export function AccountProvider({ mode, children }: { mode: AccountMode; children: ReactNode }) {
  const [account, setAccount] = useState<Account>(
    mode.kind === "accounts" ? { status: "loading" } : { status: mode.kind },
  );
  const [offer, setOffer] = useState<LinkOffer | null>(null);

  useEffect(() => {
    if (mode.kind !== "accounts") return;
    const supabase = getBrowserClient(mode);
    let current = true;
    let unsubscribe = () => {};

    async function start(mode: SupabaseSettings) {
      await supabase.auth.initialize();
      const link = await readEmailLink(mode, window.location.hash);
      if (!current) return;
      const linkProblem = link && "kind" in link ? link : null;
      if (linkProblem?.kind === "bad-link") clearLink();
      if (link && "tokens" in link) setOffer(link);

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setAccount(
          session
            ? {
                status: "signed-in",
                supabase,
                userId: session.user.id,
                email: session.user.email ?? null,
                linkProblem,
              }
            : { status: "signed-out", supabase, linkProblem },
        );
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }

    void start(mode);
    return () => {
      current = false;
      unsubscribe();
    };
  }, [mode]);

  if (offer && "supabase" in account) {
    const close = () => {
      clearLink();
      setOffer(null);
    };
    return <ConfirmLink offer={offer} account={account} onClose={close} />;
  }
  return <AccountContext value={account}>{children}</AccountContext>;
}

/** Takes the link out of the address, so that reloading doesn't open it again. */
function clearLink() {
  window.history.replaceState(null, "", window.location.pathname);
}
