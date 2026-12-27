"use client";

import { useSyncExternalStore } from "react";

/**
 * Who uses this phone, kept on the phone itself, so a customer isn't asked for
 * the same details at every visit. Customers have no login; this is a
 * convenience, never proof of who they are.
 */
const KEY = "barberflow-guest-profile";

export type DeviceProfile = {
  name?: string;
  phone?: string;
  email?: string;
  membership?: "none" | "silver" | "gold" | "platinum";
};

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): DeviceProfile {
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    return data && typeof data === "object" ? (data as DeviceProfile) : {};
  } catch {
    return {};
  }
}

export function readDeviceProfile(): DeviceProfile {
  return parse(read());
}

/** Merges, so a screen that only knows the phone doesn't wipe the name. */
export function saveDeviceProfile(patch: DeviceProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readDeviceProfile(), ...patch }));
  } catch {
    // Private browsing or a full disk: they type it again next time.
  }
}

export function forgetDeviceProfile(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}

const never = () => () => {};

/** What was stored when the screen opened; empty while the server renders. */
export function useDeviceProfile(): DeviceProfile {
  return parse(useSyncExternalStore(never, read, () => null));
}
