import { useEffect, useId, useRef, useState } from "react";

/**
 * The small booth-projector mark (design/brand/mark-small.svg: drum, body and a wedge of light at the lens), inline so CSS
 * can theme its parts (--brand-*) and animate the lamp (.fx-lamp / .fx-beam).
 * Used under 40 px: the top bar in both looks.
 *
 * The lamp's life (design/specs/brand.md §4): Strike once per app start, then
 * Sputter at rest, and a Shutter shimmer every 45–90 s. The curator working
 * and an error take over; reduced motion turns all of it off (CSS).
 */

let struck = false;

/** Next shimmer delay, 45–90 s, randomised per page load. */
export function nextShimmerDelayMs(random: () => number = Math.random): number {
  return Math.round(45_000 + random() * 45_000);
}

export const SHIMMER_MS = 1600;

type BrandLampProps = {
  pulse: string;
};

export default function BrandLamp({ pulse }: BrandLampProps) {
  // Strike plays on the first mark of this page load only.
  const [strike] = useState(() => {
    if (struck) return false;
    struck = true;
    return true;
  });
  const [shimmer, setShimmer] = useState(false);
  const wedge = `bl-wedge-${useId().replace(/:/g, "")}`;
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    const schedule = () => {
      const t = window.setTimeout(() => {
        setShimmer(true);
        const off = window.setTimeout(() => {
          setShimmer(false);
          schedule();
        }, SHIMMER_MS);
        list.push(off);
      }, nextShimmerDelayMs());
      list.push(t);
    };
    schedule();
    return () => {
      list.forEach((t) => window.clearTimeout(t));
      list.length = 0;
    };
  }, []);

  const classes = ["brand-lamp-svg"];
  if (strike) classes.push("fx-strike");
  if (shimmer) classes.push("fx-shimmer");
  classes.push(`is-${pulse}`);

  return (
    <svg
      className={classes.join(" ")}
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={wedge} x1="0" x2="1">
          <stop offset="0" style={{ stopColor: "var(--brand-lamp)" }} />
          <stop offset="1" style={{ stopColor: "var(--brand-lamp)", stopOpacity: 0.3 }} />
        </linearGradient>
      </defs>
      <circle className="bm-drum" cx="5.5" cy="6" r="4.5" />
      <circle className="bm-cut" cx="5.5" cy="6" r="1.1" />
      <rect className="bm-body" x="2" y="10" width="8.5" height="3.5" rx="1" />
      <rect className="bm-body" x="10.5" y="10.75" width="2.5" height="2" rx=".5" />
      {/* The wedge of light leaving the lens (fx-beam) and the lit lens face (fx-lamp). */}
      <g className="fx-beam">
        <polygon points="13,10.75 15.5,9.6 15.5,13.9 13,12.75" fill={`url(#${wedge})`} />
      </g>
      <g className="fx-lamp">
        <rect className="bm-lamp" x="12.6" y="10.6" width=".7" height="2.3" rx=".3" />
      </g>
    </svg>
  );
}
