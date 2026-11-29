import { useEffect, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";
import TitleDetailLink from "../TitleDetailLink";
import { formatGuideProgramTimeRange } from "../../lib/liveChannels.js";
import { guideThemeLine } from "../../lib/liveGuideUx.js";
import {
  buildProgramHoverModel,
  formatProgramEpisodeLabel,
  programDigInItem,
  programTitle,
} from "../../lib/liveProgramDetail.js";
import LiveTuneShare from "./LiveTuneShare";

export type LiveProgramSheetProps = {
  open?: boolean;
  channel?: Record<string, unknown> | null;
  program?: Record<string, unknown> | null;
  onClose?: () => void;
  onWatch?: () => void;
};

const TitleLink = TitleDetailLink as unknown as (props: {
  item: Record<string, unknown>;
  className?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  children?: ReactNode;
}) => ReactElement | null;

/**
 * Bottom sheet for program details — compact layouts open it on tap;
 * wide layouts open via `i` / long-press.
 */
export default function LiveProgramSheet({
  open = false,
  channel = null,
  program = null,
  onClose,
  onWatch,
}: LiveProgramSheetProps) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const model = program ? buildProgramHoverModel(program, { kind: "guide" }) : null;
  const digIn = program ? programDigInItem(program) : null;
  const title = programTitle(program) || String(program?.title || "").trim() || "Program";
  const year = Number(program?.year);
  const yearLabel = Number.isFinite(year) && year > 1000 ? String(year) : "";
  const episode = formatProgramEpisodeLabel(program);
  const overview = String(program?.overview || program?.summary || model?.overview || "").trim();
  const art = String(
    program?.art_url || program?.backdrop_url || program?.poster_url || "",
  ).trim();
  const theme = guideThemeLine(channel);
  const timeRange = formatGuideProgramTimeRange(program);

  return createPortal(
    <div
      className="live-program-sheet-root"
      data-testid="live-program-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="live-program-sheet-backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="live-program-sheet">
        {art ? <img className="live-program-sheet-art" src={art} alt="" /> : null}
        <div className="live-program-sheet-body">
          <p className="live-program-sheet-channel">
            {channel?.number != null ? `${channel.number} · ` : ""}
            {String(channel?.name || "Channel")}
            {timeRange ? ` · ${timeRange}` : ""}
          </p>
          <h2 className="live-program-sheet-title">
            {title}
            {yearLabel ? ` (${yearLabel})` : ""}
          </h2>
          {episode ? <p className="live-program-sheet-episode">{episode}</p> : null}
          {overview ? <p className="live-program-sheet-synopsis">{overview}</p> : null}
          {theme ? <p className="live-program-sheet-theme">{theme}</p> : null}
          <div className="live-program-sheet-actions">
            <button type="button" className="primary" data-testid="live-program-sheet-watch" onClick={onWatch}>
              Watch
            </button>
            {digIn ? (
              <TitleLink item={digIn} className="ghost">
                Title details
              </TitleLink>
            ) : null}
            <LiveTuneShare
              channelId={String(channel?.id || "")}
              channelName={String(channel?.name || "")}
              iconOnly
            />
            <button type="button" className="ghost" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
