import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import ProjectorIllustration from "./brand/ProjectorIllustration";
import {
  HEALTH_PATH,
  backoffDelay,
  getServerState,
  markServerDown,
  markServerUp,
  retryStatus,
  subscribeServerState,
} from "../lib/serverHealth";

async function serverAnswers(): Promise<boolean> {
  try {
    const response = await fetch(HEALTH_PATH, { credentials: "include", cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Covers the page while the server is unreachable (boards/system/back-soon).
 * Mounted once at the app root; the route underneath is left alone, so the
 * page is back as it was when the server answers.
 */
export default function BackSoonScreen() {
  const state = useSyncExternalStore(subscribeServerState, getServerState, getServerState);
  const [tries, setTries] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // A failed request: confirm with the health check before covering the page.
  useEffect(() => {
    if (state !== "checking") return undefined;
    let cancelled = false;
    serverAnswers().then((ok) => {
      if (cancelled) return;
      if (ok) {
        markServerUp();
      } else {
        setTries(1);
        markServerDown();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state]);

  // Down: wait, retry, back off.
  useEffect(() => {
    if (state !== "down" || tries < 1) return undefined;
    const wait = backoffDelay(tries - 1);
    const due = Date.now() + wait;
    setSecondsLeft(wait / 1000);
    const tick = window.setInterval(() => setSecondsLeft(Math.max(0, (due - Date.now()) / 1000)), 250);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      window.clearInterval(tick);
      const ok = await serverAnswers();
      if (cancelled) return;
      if (ok) {
        setTries(0);
        markServerUp();
      } else {
        setTries((n) => n + 1);
      }
    }, wait);
    return () => {
      cancelled = true;
      window.clearInterval(tick);
      window.clearTimeout(timer);
    };
  }, [state, tries]);

  if (state !== "down" || typeof document === "undefined") return null;
  return createPortal(
    <div className="back-soon" role="alertdialog" aria-modal="true" aria-labelledby="back-soon-title" data-testid="back-soon">
      <ProjectorIllustration className="back-soon-art" width={380} />
      <h1 id="back-soon-title">Back in a moment</h1>
      <p>
        Projectionist is restarting or can't be reached. This page reconnects by itself; anything you were
        watching picks up where it left off.
      </p>
      <p className="back-soon-tries" role="status" aria-live="polite" data-testid="back-soon-status">
        <span className="back-soon-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {retryStatus(secondsLeft, tries)}
      </p>
    </div>,
    document.body,
  );
}
