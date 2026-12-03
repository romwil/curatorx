import PosterArt from "../PosterArt";
import TitleDetailLink from "../TitleDetailLink";
import ExploreRailScroller from "./ExploreRailScroller";
import { titleDetailPath } from "../../lib/titleLinks.js";

export interface ExploreSeasonalBandProps {
  items: Array<Record<string, any>>;
  meta?: Record<string, any> | null;
}

export default function ExploreSeasonalBand({ items, meta }: ExploreSeasonalBandProps) {
  if (!items.length) return null;

  const label = String(meta?.label || meta?.shelf_name || "Seasonal").trim();
  const eyebrow = `The ${label} shelf is up`;
  const theme = String(meta?.theme || meta?.subtitle || meta?.blurb || "").trim();
  const until = String(meta?.until || meta?.ends_on || "").trim();
  const countText = `${items.length} ${items.length === 1 ? "pick" : "picks"}`;
  const metaLine = until ? `${countText} · until ${until}` : countText;

  return (
    <section
      className="ex-section ex-seasonal-band"
      aria-label={eyebrow}
      data-testid="ex-section-seasonal"
    >
      <div className="ex-seasonal-head">
        <div>
          <p className="ex-seasonal-eyebrow">{eyebrow}</p>
          {theme ? <h2 className="ex-seasonal-theme">{theme}</h2> : null}
        </div>
        <p className="ex-seasonal-meta">{metaLine}</p>
      </div>

      <ExploreRailScroller ariaLabel={`${label} shelf`} testId="ex-seasonal-track">
        {items.map((raw, idx) => {
          const item: Record<string, any> = { ...raw, in_library: raw.in_library ?? true };
          const path = titleDetailPath(item as any);
          const inner = (
            <>
              <div className="ex-poster-120">
                <PosterArt
                  posterUrl={item.poster_url}
                  title={item.title}
                  year={item.year}
                  itemId={item.id || item.rating_key || item.tmdb_id}
                />
              </div>
              <p className="ex-card-title">{item.title || "Untitled"}</p>
            </>
          );
          return (
            <article
              key={`${item.rating_key || item.tmdb_id || item.title}-${idx}`}
              role="listitem"
              className="ex-poster-card ex-poster-card-120"
            >
              {path ? (
                <TitleDetailLink item={item as any} className="ex-poster-link">
                  {inner}
                </TitleDetailLink>
              ) : (
                <div className="ex-poster-link">{inner}</div>
              )}
            </article>
          );
        })}
      </ExploreRailScroller>
    </section>
  );
}
