import { useSyncExternalStore } from "react";

function subscribeOnlineStatus(onStoreChange: () => void): () => void {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getOfflineSnapshot(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function getServerOfflineSnapshot(): boolean {
  return false;
}

/**
 * Warning-tinted bar directly under the top bar while the browser is offline
 * (design/boards/system/offline-not-found, design/specs/system.md §6).
 */
export default function OfflineBar({ classic = false }: { classic?: boolean }) {
  const offline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOfflineSnapshot,
    getServerOfflineSnapshot,
  );

  if (!offline) return null;

  return (
    <div className={`offline-bar${classic ? " offline-bar--classic" : ""}`} role="status" data-testid="offline-bar">
      <span className="material-symbols-outlined offline-bar-icon" aria-hidden="true">
        cloud_off
      </span>
      <span>
        You&apos;re offline. Showing what&apos;s already on this device; we&apos;ll reconnect when we
        can.
      </span>
    </div>
  );
}
