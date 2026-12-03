/**
 * New-look Watch controls (design/specs/watch.md): the keyboard map, playback
 * speed steps, the Shift-hold 2× controller, Up next timing and subtitle style.
 * Pure helpers so the keyboard table can be pinned by a unit test.
 */
import { formatClockMs } from "./theaterPlayer";

/** New-look skip: ±10 s on the buttons and plain arrows. */
export const WATCH_SKIP_SECONDS = 10;
/** Shift+←/→ and double-tap at the picture's edges. */
export const WATCH_LONG_SKIP_SECONDS = 30;
export const WATCH_VOLUME_STEP = 0.1;
export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
/** Shift must be held alone this long before 2× starts. */
export const SHIFT_HOLD_DELAY_MS = 250;
/** Next episode pill shows from this share of the runtime. */
export const NEXT_PILL_FROM = 0.9;
/** Up next card shows this long before the end when there is no credits marker. */
export const UP_NEXT_LEAD_MS = 30_000;
export const UP_NEXT_COUNTDOWN_S = 8;

export type WatchKeyAction =
  | { type: "toggle" }
  | { type: "skip"; seconds: number }
  | { type: "volume"; delta: number }
  | { type: "mute" }
  | { type: "captions" }
  | { type: "fullscreen" }
  | { type: "escape" }
  | { type: "speed2x" }
  | { type: "speedStep"; direction: 1 | -1 }
  | { type: "next" };

type KeyLike = { key?: string | null; shiftKey?: boolean | null };

/** The full new-look Watch keyboard map. Returns null for keys the player ignores. */
export function watchKeyAction(event: KeyLike): WatchKeyAction | null {
  const k = String(event?.key ?? "");
  const shift = Boolean(event?.shiftKey);
  switch (k) {
    case " ":
    case "k":
    case "K":
    case "s":
    case "S":
      return { type: "toggle" };
    case "ArrowLeft":
      return { type: "skip", seconds: shift ? -WATCH_LONG_SKIP_SECONDS : -WATCH_SKIP_SECONDS };
    case "ArrowRight":
      return { type: "skip", seconds: shift ? WATCH_LONG_SKIP_SECONDS : WATCH_SKIP_SECONDS };
    case "j":
    case "J":
    case "a":
    case "A":
      return { type: "skip", seconds: -WATCH_SKIP_SECONDS };
    case "l":
    case "L":
    case "d":
    case "D":
      return { type: "skip", seconds: WATCH_SKIP_SECONDS };
    case "ArrowUp":
      return { type: "volume", delta: WATCH_VOLUME_STEP };
    case "ArrowDown":
      return { type: "volume", delta: -WATCH_VOLUME_STEP };
    case "m":
    case "M":
      return { type: "mute" };
    case "c":
    case "C":
      return { type: "captions" };
    case "f":
    case "F":
      return { type: "fullscreen" };
    case "Escape":
      return { type: "escape" };
    case "2":
      return { type: "speed2x" };
    case ">":
      return { type: "speedStep", direction: 1 };
    case "<":
      return { type: "speedStep", direction: -1 };
    case "n":
    case "N":
      return { type: "next" };
    default:
      return null;
  }
}

/** One step up or down the speed list from the nearest listed speed. */
export function stepPlaybackSpeed(current: number, direction: 1 | -1): number {
  const rate = Number.isFinite(current) && current > 0 ? current : 1;
  let index = 0;
  let best = Infinity;
  PLAYBACK_SPEEDS.forEach((speed, i) => {
    const gap = Math.abs(speed - rate);
    if (gap < best) {
      best = gap;
      index = i;
    }
  });
  const next = Math.max(0, Math.min(PLAYBACK_SPEEDS.length - 1, index + direction));
  return PLAYBACK_SPEEDS[next];
}

/** "2": 2× on, press again for 1×. */
export function toggleDoubleSpeed(current: number): number {
  return current === 2 ? 1 : 2;
}

export function speedLabel(rate: number): string {
  return `${Number(rate)}×`;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;
}

type Timers = {
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
};

/**
 * Shift held alone for {@link SHIFT_HOLD_DELAY_MS} plays at 2× until release.
 * Any other key during the wait cancels it, so Shift+arrow chords never blip.
 */
export function createShiftHold({
  delayMs = SHIFT_HOLD_DELAY_MS,
  onStart,
  onEnd,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
}: { delayMs?: number; onStart: () => void; onEnd: () => void } & Timers) {
  let pending: unknown = null;
  let active = false;
  let spoiled = false;

  function cancelPending() {
    if (pending != null) clearTimer(pending);
    pending = null;
  }

  function release() {
    cancelPending();
    spoiled = false;
    if (active) {
      active = false;
      onEnd();
    }
  }

  return {
    keyDown(event: KeyLike & { repeat?: boolean }) {
      if (event?.key === "Shift") {
        if (event.repeat || pending != null || active || spoiled) return;
        pending = setTimer(() => {
          pending = null;
          active = true;
          onStart();
        }, delayMs);
        return;
      }
      if (pending != null) {
        cancelPending();
        spoiled = true;
      } else if (active) {
        active = false;
        spoiled = true;
        onEnd();
      }
    },
    keyUp(event: KeyLike) {
      if (event?.key === "Shift") release();
    },
    blur: release,
    isActive: () => active,
  };
}

export type UpNextState = { pill: boolean; card: boolean };

/** When the Next episode pill and the Up next card show. */
export function upNextState({
  nowMs,
  durationMs,
  hasNext,
  creditsMs = null,
}: {
  nowMs: number;
  durationMs: number;
  hasNext: boolean;
  creditsMs?: number | null;
}): UpNextState {
  if (!hasNext || !(durationMs > 0) || !(nowMs >= 0)) return { pill: false, card: false };
  const credits = creditsMs != null && creditsMs > 0 && creditsMs < durationMs ? creditsMs : null;
  const pillFrom = Math.min(durationMs * NEXT_PILL_FROM, credits ?? Infinity);
  const cardFrom = credits ?? Math.max(0, durationMs - UP_NEXT_LEAD_MS);
  return { pill: nowMs >= pillFrom, card: nowMs >= cardFrom };
}

/** Remaining time under the scrubber: "−0:41:46". */
export function formatRemainingMs(nowMs: number, durationMs: number): string {
  if (!(durationMs > 0)) return "–:––";
  return `−${formatClockMs(Math.max(0, durationMs - Math.max(0, nowMs)))}`;
}

/** Scrubber hover: the time under the pointer. */
export function hoverTimeMs(
  pointerX: number,
  left: number,
  width: number,
  durationMs: number,
): number {
  if (!(width > 0) || !(durationMs > 0)) return 0;
  const ratio = Math.max(0, Math.min(1, (pointerX - left) / width));
  return Math.round(ratio * durationMs);
}

export type SubtitleSize = "s" | "m" | "l";
export type SubtitlePosition = "bottom" | "top";
export type SubtitleStyle = { size: SubtitleSize; position: SubtitlePosition };

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = { size: "m", position: "bottom" };
export const SUBTITLE_STYLE_KEY_PREFIX = "projectionist.subtitle_style.";
/** Subtitle px at a 1440-wide picture (scaled with the picture). */
export const SUBTITLE_SIZE_PX: Record<SubtitleSize, number> = { s: 22, m: 30, l: 40 };

type StorageLike = Pick<Storage, "getItem" | "setItem"> | null | undefined;

export function subtitleStyleKey(profileId: unknown): string {
  const id = String(profileId ?? "").trim();
  return `${SUBTITLE_STYLE_KEY_PREFIX}${id || "device"}`;
}

export function normalizeSubtitleStyle(raw: unknown): SubtitleStyle {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const size = value.size === "s" || value.size === "l" ? value.size : "m";
  const position = value.position === "top" ? "top" : "bottom";
  return { size, position };
}

/** Per-profile subtitle Size and Position, remembered across titles. */
export function loadSubtitleStyle(
  profileId: unknown,
  storage: StorageLike = globalThis.localStorage,
): SubtitleStyle {
  try {
    const raw = storage?.getItem?.(subtitleStyleKey(profileId));
    return raw ? normalizeSubtitleStyle(JSON.parse(raw)) : { ...DEFAULT_SUBTITLE_STYLE };
  } catch {
    return { ...DEFAULT_SUBTITLE_STYLE };
  }
}

export function persistSubtitleStyle(
  profileId: unknown,
  style: Partial<SubtitleStyle>,
  storage: StorageLike = globalThis.localStorage,
): SubtitleStyle {
  const next = normalizeSubtitleStyle({ ...loadSubtitleStyle(profileId, storage), ...style });
  try {
    storage?.setItem?.(subtitleStyleKey(profileId), JSON.stringify(next));
  } catch {
    // localStorage unavailable
  }
  return next;
}

export type WatchTitleBlock = { kicker: string; title: string; year: string; meta: string };

function runtimeLabel(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (!(minutes > 0)) return "";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * Top-scrim title block. Movie: title + year, meta = runtime. Episode: kicker =
 * show, title = "S2 E5 · Episode title", meta = runtime.
 */
export function watchTitleBlock(
  session: Record<string, any> | null | undefined,
  durationMs = 0,
): WatchTitleBlock {
  const runtime = runtimeLabel(Number(durationMs) || Number(session?.duration_ms) || 0);
  const title = String(session?.title ?? "").trim();
  const show = String(session?.show_title ?? "").trim();
  if (show) {
    const season = Number(session?.season);
    const episode = Number(session?.episode);
    const numbered =
      Number.isFinite(season) &&
      Number.isFinite(episode) &&
      session?.season != null &&
      session?.episode != null;
    const line = numbered ? `S${season} E${episode}${title ? ` · ${title}` : ""}` : title || show;
    return { kicker: show, title: line, year: "", meta: runtime };
  }
  const year = session?.year ? String(session.year) : "";
  return { kicker: "", title: title || "Play", year, meta: runtime };
}

/** The Player section of the `?` shortcut sheet (same table as {@link watchKeyAction}). */
export const WATCH_SHORTCUTS: { keys: string; description: string }[] = [
  { keys: "Space, K, S", description: "Play or pause" },
  { keys: "←, J, A / →, L, D", description: "Back or forward 10 seconds" },
  { keys: "Shift + ← / →", description: "Back or forward 30 seconds" },
  { keys: "↑ / ↓", description: "Volume up or down" },
  { keys: "M", description: "Mute or unmute" },
  { keys: "C", description: "Subtitles on or off" },
  { keys: "F", description: "Fullscreen" },
  { keys: "Hold Shift", description: "Play at 2× while held" },
  { keys: "2", description: "2× speed on or off" },
  { keys: "> / <", description: "Faster or slower" },
  { keys: "N", description: "Next episode" },
  { keys: "Esc", description: "Close a panel, then leave fullscreen" },
];
