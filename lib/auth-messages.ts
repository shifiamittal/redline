import {
  isAuthError,
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  isAuthWeakPasswordError,
} from "@supabase/supabase-js";

export type AuthProblem = {
  kind:
    | "wrong-credentials"
    | "unconfirmed-email"
    | "weak-password"
    | "same-password"
    | "bad-link"
    | "needs-new-link"
    | "rate-limit"
    | "network"
    | "service"
    | "unknown";
  message: string;
};

const NEEDS_NEW_LINK: AuthProblem = {
  kind: "needs-new-link",
  message: "It's been too long since you opened the link. Ask for a new one, then set your password.",
};

/**
 * Turns a Supabase sign-in error into what the person is told. Supabase's own
 * wording is never passed through.
 */
export function explainAuthError(error: unknown): AuthProblem {
  if (isAuthRetryableFetchError(error)) {
    // Status 0 means the request never got an answer.
    return error.status
      ? { kind: "service", message: "The sign-in service isn't working right now. Try again in a few minutes." }
      : { kind: "network", message: "Redline couldn't connect. Check your internet connection, then try again." };
  }
  if (isAuthWeakPasswordError(error)) {
    return { kind: "weak-password", message: explainWeakPassword(error.reasons) };
  }

  if (isAuthSessionMissingError(error)) return NEEDS_NEW_LINK;

  switch (isAuthError(error) ? error.code : undefined) {
    case "invalid_credentials":
      return {
        kind: "wrong-credentials",
        message: "That email and password don't match an account. Check both, or reset your password.",
      };
    case "email_not_confirmed":
      return {
        kind: "unconfirmed-email",
        message: "You haven't confirmed your email yet. Open the link we sent you, then sign in.",
      };
    case "same_password":
      return { kind: "same-password", message: "That's already your password. Choose a different one." };
    case "session_expired":
    case "reauthentication_needed":
      return NEEDS_NEW_LINK;
    case "email_address_invalid":
    case "validation_failed":
      return { kind: "unknown", message: "That email address wasn't accepted. Check it for typing mistakes." };
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return { kind: "rate-limit", message: "That's too many tries in a short time. Wait a few minutes, then try again." };
    case "user_already_exists":
    case "email_exists":
      return {
        kind: "unknown",
        message: "We couldn't create an account with those details. If you already have an account, sign in or reset your password.",
      };
    default:
      return { kind: "unknown", message: "Something went wrong. Try again." };
  }
}

/** The same, for an error met while opening a link from an email. */
export function explainLinkError(error: unknown): AuthProblem {
  const problem = explainAuthError(error);
  // With no connection or an outage the link may still be good, so don't blame it.
  if (["network", "service", "rate-limit"].includes(problem.kind)) return problem;
  return { kind: "bad-link", message: "That link didn't work. It may have expired or been used already." };
}

function explainWeakPassword(reasons: readonly string[]): string {
  if (reasons.includes("pwned")) {
    return "That password has turned up in a leak of stolen passwords. Choose a different one.";
  }
  const needsLength = reasons.includes("length");
  const needsMix = reasons.includes("characters");
  if (needsLength && needsMix) return "Use a longer password with a mix of letters, numbers and symbols.";
  if (needsLength) return "That password is too short. Choose a longer one.";
  if (needsMix) return "Use a mix of capital and small letters, numbers and symbols.";
  return "That password is too easy to guess. Choose a stronger one.";
}
