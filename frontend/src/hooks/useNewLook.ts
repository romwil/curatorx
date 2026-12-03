import { useCallback, useEffect, useState } from "react";
import { patchAuthMe } from "../api/client";
import { clearAuthSnapshot, loadAuthSnapshot, peekAuthSnapshot } from "../lib/authGate.js";
import { NEW_LOOK_EVENT, applyNewLook, newLookFromSnapshot, readStoredNewLook } from "../lib/newLook";

function initial(): boolean {
  const snap = peekAuthSnapshot();
  return snap ? newLookFromSnapshot(snap) : readStoredNewLook();
}

/** Whether this profile sees the new look, kept in step across the page. */
export function useNewLook(): boolean {
  const [on, setOn] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    loadAuthSnapshot()
      .then((snap: any) => {
        if (cancelled || !snap?.ok) return;
        const next = newLookFromSnapshot(snap);
        setOn(next);
        if (next !== readStoredNewLook() || next !== (document.documentElement.dataset.look === "new")) {
          applyNewLook(next);
        }
      })
      .catch(() => {});
    const onChange = (event: Event) => setOn(Boolean((event as CustomEvent).detail?.on));
    window.addEventListener(NEW_LOOK_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(NEW_LOOK_EVENT, onChange);
    };
  }, []);

  return on;
}

/** Save the switch to the profile and switch the page over. */
export function useSetNewLook() {
  return useCallback(async (next: boolean) => {
    await patchAuthMe({ ui_new_look: next });
    clearAuthSnapshot();
    applyNewLook(next);
  }, []);
}
