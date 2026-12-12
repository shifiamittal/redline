"use client";

import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import styles from "./confirm-dialog.module.css";

type Props = {
  title: string;
  children: ReactNode;
  /** The way back. It comes first, so it's where the keyboard starts. */
  cancel: string;
  confirm: string;
  /** Which of the two is the solid button. */
  primary: "cancel" | "confirm";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * A question that has to be answered before anything else. The browser's own
 * dialog keeps the keyboard inside, closes on Escape and gives the keyboard back
 * to where it was. Open for as long as it is on the page.
 */
export function ConfirmDialog({ title, children, cancel, confirm, primary, busy = false, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  // A layout effect, so it closes while it is still on the page and the keyboard can go back.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const look = (which: Props["primary"]) => (which === primary ? `button ${styles.main}` : "button button-secondary");
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      // A browser can close it without asking, on a second Escape for one.
      onClose={() => !dialog.current?.open && onCancel()}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div id={`${id}-body`} className={styles.body}>{children}</div>
      <div className={styles.actions}>
        <button type="button" className={look("cancel")} aria-disabled={busy} onClick={() => !busy && onCancel()}>{cancel}</button>
        <button type="button" className={look("confirm")} aria-disabled={busy} onClick={() => !busy && onConfirm()}>{confirm}</button>
      </div>
    </dialog>
  );
}
