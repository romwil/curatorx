/**
 * The "New look" switch: a per-profile setting (owner-only to start, off by
 * default) that turns on the redesigned UI. Every redesigned screen reads it
 * from here, so one switch moves them all.
 *
 * The server is the source of truth (`/api/features` → `user.ui_new_look`).
 * The last value is kept in localStorage only to avoid a flash of the other
 * look on load. `<html data-look="new">` lets CSS scope new-look rules.
 */

import type { JsParam } from "../api/types";

export const NEW_LOOK_EVENT = "projectionist:new-look";
const STORAGE_KEY = "projectionist.newLook";

/**
 * The switch from an auth snapshot. The server decides who may have it on
 * (owner-only for now), so the client reads the profile's flag as given.
 */
export function newLookFromSnapshot(snap: JsParam): boolean {
  if (!snap) return false;
  const user = snap?.features?.user || snap?.user || null;
  return Boolean(user?.ui_new_look);
}

export function readStoredNewLook(): boolean {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function storeNewLook(on: boolean) {
  try {
    if (on) globalThis.localStorage?.setItem(STORAGE_KEY, "1");
    else globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Private windows: the server value still wins on the next load.
  }
}

/** Mark the document, remember the value, and tell every listener. */
export function applyNewLook(on: boolean) {
  storeNewLook(on);
  if (typeof document !== "undefined") {
    if (on) document.documentElement.dataset.look = "new";
    else delete document.documentElement.dataset.look;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NEW_LOOK_EVENT, { detail: { on } }));
  }
}
