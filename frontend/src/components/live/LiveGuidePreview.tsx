import { useEffect, useMemo, useState, type ReactNode } from "react";
import TitleDetailLink from "../TitleDetailLink";
import {
  formatGuideProgramTimeRange,
  formatWallTime,
} from "../../lib/liveChannels.js";
import {
  GUIDE_PREVIEW_SETTLE_MS,
  guideThemeLine,
  isGuideCompact,
} from "../../lib/liveGuideUx.js";
import {
  buildProgramHoverModel,
  formatProgramEpisodeLabel,
  programDigInItem,
  programTitle,
} from "../../lib/liveProgramDetail.js";
import LiveTuneShare from "./LiveTuneShare";

export type LiveGuidePreviewProgram = {
  title?: string;
  year?: number | string | null;
  rating?: string;
  content_rating?: string;
  overview?: string;
  summary?: string;
  start?: number;
  stop?: number;
  ends_at?: number;
  isFlex?: boolean;
  is_flex?: boolean;
  poster_url?: string;
  art_url?: string;
  backdrop_url?: string;
  genre?: string;
  runtime?: string | number;
  duration_seconds?: number;
  durationSeconds?: number;
  [key: string]: unknown;
};

export type LiveGuidePreviewChannel = {
  id: string;
  name?: string;
  number?: number | string | null;
  theme?: string;
  theme_line?: string;
  craft_filters?: Record<string, unknown>;
  [key: string]: unknown;
};

export type LiveGuidePreviewProps = {
  channel?: LiveGuidePreviewChannel | null;
  program?: LiveGuidePreviewProgram | null;
  /** When true, the live video fills the art slot (Guide from Watch). */
  watching?: boolean;
  /** Slot for the mounted LivePlayer video (parent positions the player). */
  videoSlot?: ReactNode;
  compact?: boolean;
  viewportWidth?: number;
  onWatch?: () => void;
  onBackFullscreen?: () => void;
  onDetails?: () => void;
};

function runtimeLabel(program: LiveGuidePreviewProgram | null | undefined): string {
  if (!program) return "";
  if (program.runtime != null && String(program.runtime).trim()) {
    return String(program.runtime).trim();
  }
  const sec = Number(program.durationSeconds ?? program.duration_seconds);
  if (!Number.isFinite(sec) || sec <= 0) return "";
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function artUrl(program: LiveGuidePreviewProgram | null | undefined): string {
  if (!program) return "";
  return String(
    program.art_url || program.backdrop_url || program.poster_url || "",
  ).trim();
}

/**
 * Art-first preview header for the Live Guide.
 * Updates after {@link GUIDE_PREVIEW_SETTLE_MS} of settled focus so arrow runs
 * do not flicker. Wide layouts retire the hover card; compact uses a slim strip.
 */
export default function LiveGuidePreview({
  channel = null,
  program = null,
  watching = false,
  videoSlot = null,
  compact: compactProp,
  viewportWidth,
  onWatch,
  onBackFullscreen,
  onDetails,
}: LiveGuidePreviewProps) {
  const compact =
    compactProp ??
    (viewportWidth != null ? isGuideCompact(viewportWidth) : false);

  const [settled, setSettled] = useState({ channel, program, watching });
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled({ channel, program, watching });
    }, GUIDE_PREVIEW_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [channel, program, watching]);

  const ch = settled.channel;
  const prog = settled.program;
  const isWatching = settled.watching;
  const model = useMemo(
    () => (prog && !prog.isFlex && !prog.is_flex ? buildProgramHoverModel(prog, { kind: "guide" }) : null),
    [prog],
  );
  const digIn = prog ? programDigInItem(prog) : null;
  const title = programTitle(prog) || String(prog?.title || "").trim() || "Nothing selected";
  const year = Number(prog?.year);
  const yearLabel = Number.isFinite(year) && year > 1000 ? String(year) : "";
  const episode = formatProgramEpisodeLabel(prog);
  const theme = guideThemeLine(ch);
  const stop = Number(prog?.stop ?? prog?.ends_at);
  const endsLabel = Number.isFinite(stop) ? formatWallTime(stop) : "";
  const timeRange = formatGuideProgramTimeRange(prog);
  const rating = String(prog?.content_rating || prog?.rating || "").trim();
  const genre = String(prog?.genre || "").trim();
  const runtime = runtimeLabel(prog);
  const metaBits = [timeRange, genre, rating, runtime].filter(Boolean);
  const eyebrow = ch
    ? `ON NOW · CHANNEL ${ch.number != null ? ch.number : "—"}`
    : "LIVE GUIDE";
  const overview = String(prog?.overview || prog?.summary || model?.overview || "").trim();
  const art = artUrl(prog);

  if (compact) {
    return (
      <header
        className="live-guide-preview live-guide-preview--compact"
        data-testid="live-guide-preview"
        aria-live="polite"
      >
        <div className="live-guide-preview-strip">
          {isWatching && videoSlot ? (
            <div className="live-guide-preview-thumb live-guide-preview-thumb--video" data-testid="live-guide-preview-video">
              {videoSlot}
              <span className="live-guide-preview-watching-badge">WATCHING</span>
            </div>
          ) : art ? (
            <img className="live-guide-preview-thumb" src={art} alt="" />
          ) : (
            <div className="live-guide-preview-thumb live-guide-preview-thumb--empty" aria-hidden="true" />
          )}
          <div className="live-guide-preview-strip-copy">
            <p className="live-guide-preview-strip-title">{title}{yearLabel ? ` (${yearLabel})` : ""}</p>
            <p className="live-guide-preview-strip-meta">
              {[ch?.name, timeRange].filter(Boolean).join(" · ")}
            </p>
          </div>
          {isWatching ? (
            <button
              type="button"
              className="primary"
              data-testid="live-guide-preview-back"
              onClick={onBackFullscreen}
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              data-testid="live-guide-preview-watch"
              onClick={onWatch}
              disabled={!ch?.id}
            >
              Watch
            </button>
          )}
        </div>
      </header>
    );
  }

  return (
    <header
      className={`live-guide-preview${isWatching ? " live-guide-preview--watching" : ""}`}
      data-testid="live-guide-preview"
      aria-live="polite"
    >
      <div className="live-guide-preview-art" data-testid="live-guide-preview-art">
        {isWatching && videoSlot ? (
          <div className="live-guide-preview-video" data-testid="live-guide-preview-video">
            {videoSlot}
          </div>
        ) : art ? (
          <img src={art} alt="" />
        ) : (
          <div className="live-guide-preview-art-empty" aria-hidden="true" />
        )}
        {ch?.number != null || ch?.name ? (
          <span className="live-guide-preview-channel-chip">
            {ch?.number != null ? `${ch.number} · ` : ""}
            {ch?.name || "Channel"}
          </span>
        ) : null}
        {isWatching ? (
          <span className="live-guide-preview-watching-badge">WATCHING</span>
        ) : endsLabel ? (
          <span className="live-guide-preview-live-badge">LIVE · ends {endsLabel}</span>
        ) : null}
      </div>

      <div className="live-guide-preview-details">
        <p className="live-guide-preview-eyebrow">{eyebrow}</p>
        <h2 className="live-guide-preview-title">
          {title}
          {yearLabel ? <span className="live-guide-preview-year"> {yearLabel}</span> : null}
        </h2>
        {episode ? <p className="live-guide-preview-episode">{episode}</p> : null}
        {metaBits.length ? (
          <p className="live-guide-preview-meta">{metaBits.join(" · ")}</p>
        ) : null}
        {overview ? (
          <p className="live-guide-preview-synopsis">{overview}</p>
        ) : null}
        {theme ? (
          <p className="live-guide-preview-theme" data-testid="live-guide-preview-theme">
            {theme}
          </p>
        ) : null}

        <div className="live-guide-preview-actions">
          {isWatching ? (
            <button
              type="button"
              className="primary"
              data-testid="live-guide-preview-back"
              onClick={onBackFullscreen}
            >
              Back to fullscreen
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              data-testid="live-guide-preview-watch"
              onClick={onWatch}
              disabled={!ch?.id}
            >
              Watch
            </button>
          )}
          {digIn ? (
            <TitleDetailLink
              item={digIn}
              className="ghost"
              onClick={() => onDetails?.()}
            >
              Details
            </TitleDetailLink>
          ) : (
            <button
              type="button"
              className="ghost"
              data-testid="live-guide-preview-details"
              onClick={onDetails}
              disabled={!prog || prog.isFlex || prog.is_flex}
            >
              Details
            </button>
          )}
          <LiveTuneShare channelId={ch?.id} channelName={ch?.name || ""} iconOnly />
        </div>
      </div>
    </header>
  );
}
