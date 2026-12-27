"use client";

import { useEffect } from "react";

/** Catches a device nobody is touching. */
const POLL_MS = 60_000;
/** Taps trigger a check too, but no more often than this. */
const TAP_GAP_MS = 5_000;

/** Set while the user is signing out themselves, which is not worth a notice. */
let signingOut = false;

export function expectSignOut(): void {
  signingOut = true;
}

/**
 * An account works on one device at a time: signing in elsewhere ends this
 * session (`signIn`). Without this, the losing device would keep showing a
 * portal where every button fails with "check your connection". It asks the
 * server when the screen is returned to, when it is tapped, and now and then,
 * and leaves for the login screen once the answer is a definite no.
 */
export function SessionWatch({ loginPath }: { loginPath: "/" | "/platform" }) {
  useEffect(() => {
    signingOut = false;
    let stopped = false;
    let checking = false;
    let lastCheck = 0;
    let tapTimer: ReturnType<typeof setTimeout> | undefined;

    async function check() {
      if (stopped || checking || signingOut) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        if (response.status === 401 && !stopped && !signingOut) {
          stopped = true;
          window.location.replace(`${loginPath}?ended=1`);
        }
      } catch {
        // Offline: we do not know, so stay put.
      } finally {
        checking = false;
      }
    }

    const onReturn = () => {
      if (document.visibilityState === "visible") void check();
    };
    // A tap inside the gap is checked when the gap ends, never dropped.
    const onTap = () => {
      clearTimeout(tapTimer);
      const wait = lastCheck + TAP_GAP_MS - Date.now();
      if (wait <= 0) void check();
      else tapTimer = setTimeout(check, wait);
    };

    const timer = setInterval(onReturn, POLL_MS);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    document.addEventListener("pointerdown", onTap, true);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(tapTimer);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
      document.removeEventListener("pointerdown", onTap, true);
    };
  }, [loginPath]);

  return null;
}

/** Shown on the login screen after `<SessionWatch>` sent somebody there. */
export function SessionEndedNotice() {
  return (
    <div
      role="status"
      className="mb-5 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-sm text-[var(--text)]"
    >
      <p className="font-semibold">You&apos;ve been signed out</p>
      <p className="mt-0.5 text-[var(--text-muted)]">
        This account was signed in on another device, or your session expired.
        Each account works on one device at a time.
      </p>
    </div>
  );
}
