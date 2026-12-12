"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ConfirmDialog } from "../components/confirm-dialog.tsx";

/** The result on the screen, for as long as it's there. */
export type OpenResult = {
  /** Whether leaving would lose it. */
  unsaved: boolean;
  /** Whether there is a library to save it in. */
  canSave: boolean;
  /** Called once the person has agreed to lose it. */
  onDiscard: () => void;
  /** Puts a new check in its place. */
  onStartOver: () => void;
};

type Guard = { watch: (result: OpenResult | null) => void; ask: (leave: () => void) => void };
const GuardContext = createContext<Guard>({ watch: () => {}, ask: (leave) => leave() });

/** Says what is on the screen, and gives back a way to ask before doing something that would close it. */
export function useLeaveGuard(result: OpenResult | null): Guard["ask"] {
  const { watch, ask } = use(GuardContext);
  // On every render, so that the guard never acts on an older one.
  useEffect(() => {
    watch(result);
    return () => watch(null);
  });
  return ask;
}

/** Marks the extra step in the browser's history. */
const STEP = "redlineUnsaved";
const isOnStep = () => Boolean((window.history.state as Record<string, unknown> | null)?.[STEP]);

/** A browser shows its own words for this, so there are none to choose. */
function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
}

/**
 * Asks before a result that isn't saved is lost: by a link, the browser's Back
 * button, starting again, or closing the tab. Back can't be refused once it is
 * pressed, so an unsaved result adds one step to the history at the same address.
 * Back then only leaves that step, and there is still time to ask.
 */
export function LeaveGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const result = useRef<OpenResult>(null);
  const onStep = useRef(false);
  const [asking, setAsking] = useState<{ canSave: boolean; leave: () => void } | null>(null);

  const watch = useCallback((next: OpenResult | null) => {
    result.current = next;
    if (!next?.unsaved) return window.removeEventListener("beforeunload", warnBeforeUnload);
    window.addEventListener("beforeunload", warnBeforeUnload);
    if (!isOnStep()) addStep();
    onStep.current = true;
  }, []);

  const ask = useCallback((leave: () => void) => {
    const open = result.current;
    if (open?.unsaved) setAsking({ canSave: open.canSave, leave });
    else leave();
  }, []);

  useEffect(() => {
    onStep.current = isOnStep();
    if (!onStep.current) window.history.scrollRestoration = "auto";
    setAsking(null);

    function onPopState() {
      const left = onStep.current && !isOnStep();
      onStep.current = isOnStep();
      if (!left || window.location.pathname !== pathname) return;
      // With nothing to lose, the extra step goes by unseen.
      if (!result.current?.unsaved) return window.history.back();
      addStep();
      onStep.current = true;
      ask(() => window.history.go(-2));
    }

    function onClick(event: MouseEvent) {
      const open = result.current;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!open || !link?.href || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href);
      // Another site is a full page load, which the browser asks about itself.
      if (to.origin !== window.location.origin) return;
      const here = to.pathname === window.location.pathname;
      if (!here && !open.unsaved) return;
      event.preventDefault();
      event.stopPropagation();
      if (here && to.hash) {
        // Such as "Skip to content". Followed by hand, because the browser would add a step of its own.
        const place = document.getElementById(to.hash.slice(1));
        place?.scrollIntoView();
        return place?.focus();
      }
      // Takes the place of the extra step, so that Back works as it would have.
      ask(here ? open.onStartOver : () => router.replace(to.pathname + to.search + to.hash));
    }

    window.addEventListener("popstate", onPopState);
    // Before the link's own handler sees it.
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("click", onClick, true);
    };
  }, [ask, pathname, router]);

  function leave() {
    result.current?.onDiscard();
    watch(null);
    setAsking(null);
    asking?.leave();
  }

  return (
    <GuardContext value={useMemo(() => ({ watch, ask }), [watch, ask])}>
      {children}
      {asking && (
        <ConfirmDialog
          title={asking.canSave ? "Leave without saving?" : "Leave this result?"}
          cancel="Stay on this result"
          confirm={asking.canSave ? "Leave without saving" : "Leave and lose it"}
          primary="cancel"
          onCancel={() => setAsking(null)}
          onConfirm={leave}
        >
          {asking.canSave ? (
            <p>This result isn&rsquo;t in your library. If you leave now, you lose it, along with any answers to your questions. To see it again, you&rsquo;d have to check the contract again.</p>
          ) : (
            <p>This copy of Redline has no accounts, so it can&rsquo;t save results. If you leave now, you lose this one, along with any answers to your questions. Copy anything you want to keep first.</p>
          )}
        </ConfirmDialog>
      )}
    </GuardContext>
  );
}

function addStep() {
  // Or the page would jump when Back is pressed and the person decides to stay.
  window.history.scrollRestoration = "manual";
  // The rest of the state is Next.js's own, which it needs to draw this page again.
  window.history.pushState({ ...window.history.state, [STEP]: true }, "", window.location.href);
}
