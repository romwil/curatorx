import { Link } from "react-router-dom";
import PosterArt from "../PosterArt";
import TitleDetailLink from "../TitleDetailLink";
import ExploreRailScroller from "./ExploreRailScroller";
import {
  filterNewCollectionItems,
  type NewCollectionTab,
} from "../../lib/exploreNew";
import { titleDetailPath } from "../../lib/titleLinks.js";

export interface ExploreNewCollectionRailProps {
  recentlyAdded: Array<Record<string, any>>;
  recentReleases: Array<Record<string, any>>;
  activeTab: NewCollectionTab;
  onSelectTab: (tab: NewCollectionTab) => void;
}

export default function ExploreNewCollectionRail({
  recentlyAdded,
  recentReleases,
  activeTab,
  onSelectTab,
}: ExploreNewCollectionRailProps) {
  if (!recentlyAdded.length && !recentReleases.length) return null;

  const hasRecentReleases = recentReleases.length > 0;
  const effectiveTab: NewCollectionTab =
    activeTab === "recent_releases" && !hasRecentReleases ? "all" : activeTab;

  const tabs: Array<{ id: NewCollectionTab; label: string }> = [
    { id: "all", label: "All" },
    { id: "movie", label: "Movies" },
    { id: "show", label: "TV" },
  ];
  if (hasRecentReleases) {
    tabs.push({ id: "recent_releases", label: "Recent releases" });
  }

  const visibleItems = filterNewCollectionItems(recentlyAdded, recentReleases, effectiveTab);
  const seeAllTo =
    effectiveTab === "recent_releases"
      ? "/explore/section/recent-releases"
      : `/explore/section/recently-added${
          effectiveTab === "movie" || effectiveTab === "show" ? `?media_type=${effectiveTab}` : ""
        }`;

  return (
    <section
      className="ex-section"
      aria-labelledby="ex-new-heading"
      data-testid="ex-section-new"
    >
      <div className="ex-rail-head">
        <div className="ex-rail-head-left">
          <h2 id="ex-new-heading" className="ex-rail-title">
            New in the collection
          </h2>
          <div
            className="ex-toggle-bar"
            role="tablist"
            aria-label="Filter new titles"
            data-testid="ex-new-tabs"
          >
            {tabs.map((t) => {
              const selected = effectiveTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`ex-toggle-pill${selected ? " is-active" : ""}`}
                  onClick={() => onSelectTab(t.id)}
                  data-testid={`ex-new-tab-${t.id}`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
        <Link to={seeAllTo} className="ex-see-all">
          See all
        </Link>
      </div>

      {visibleItems.length > 0 ? (
        <ExploreRailScroller ariaLabel="New in the collection" testId="ex-new-track">
          {visibleItems.map((raw, idx) => {
            const item: Record<string, any> = { ...raw, in_library: raw.in_library ?? true };
            const path = titleDetailPath(item as any);
            const inner = (
              <>
                <div className="ex-poster-140">
                  <PosterArt
                    posterUrl={item.poster_url}
                    title={item.title}
                    year={item.year}
                    itemId={item.id || item.rating_key || item.tmdb_id}
                  />
                </div>
                <p className="ex-card-title">{item.title || "Untitled"}</p>
                {item.year ? <p className="ex-card-year">{item.year}</p> : null}
              </>
            );
            return (
              <article
                key={`${item.rating_key || item.tmdb_id || item.title}-${idx}`}
                role="listitem"
                className="ex-poster-card ex-poster-card-140"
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
      ) : null}
    </section>
  );
}
