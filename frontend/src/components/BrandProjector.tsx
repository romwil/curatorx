import { useId } from "react";

/**
 * The full booth-projector mark (design/brand/mark.svg) for 40 px and up:
 * sign-in, join and first-run setup. Inline so it follows the theme through
 * --brand-* and its lamp shares the small mark's sputter (.fx-lamp / .fx-beam).
 */
export default function BrandProjector({ size = 56 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  const halo = `bp-halo-${id}`;
  const drum = { fill: "var(--brand-drum)" };
  const body = { fill: "var(--brand-body)" };
  const cut = { fill: "var(--brand-cut)" };
  const lamp = { fill: "var(--brand-lamp)" };
  return (
    <svg
      className="brand-lamp-svg brand-projector"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      focusable="false"
      aria-hidden="true"
      data-testid="brand-projector"
    >
      <defs>
        <radialGradient id={halo}>
          <stop offset="0" style={{ stopColor: "var(--brand-lamp)", stopOpacity: 0.6 }} />
          <stop offset="1" style={{ stopColor: "var(--brand-drum)", stopOpacity: 0 }} />
        </radialGradient>
      </defs>
      <circle cx="31" cy="15" r="13" style={drum} />
      <circle cx="31" cy="15" r="2.4" style={cut} />
      <rect x="4" y="23" width="20" height="20" rx="4.5" style={body} />
      <rect x="8.5" y="9" width="6.5" height="15" rx="1.2" style={body} />
      <rect x="6.5" y="6.5" width="10.5" height="3.2" rx="1.2" style={body} />
      <rect x="23" y="27.5" width="20" height="13" rx="2.2" style={body} />
      <rect x="43" y="30" width="12" height="7" rx="2" style={body} />
      <rect x="53.5" y="28.5" width="4" height="10" rx="1.2" style={body} />
      <circle cx="39" cy="47.5" r="8" style={drum} />
      <circle cx="39" cy="47.5" r="1.8" style={cut} />
      <polygon points="25,41 33,41 35.5,59.5 22.5,59.5" style={body} />
      <rect x="10" y="59.5" width="40" height="4" rx="1.6" style={body} />
      <circle cx="31" cy="15" r="8.5" fill="none" strokeOpacity=".35" strokeWidth="1.1" style={{ stroke: "var(--brand-cut)" }} />
      <circle cx="39" cy="47.5" r="4.8" fill="none" strokeOpacity=".35" strokeWidth="1" style={{ stroke: "var(--brand-cut)" }} />
      <path d="M8 27 H20 M8 30 H20" strokeOpacity=".3" strokeWidth="1.1" style={{ stroke: "var(--brand-cut)" }} />
      <rect x="27" y="30.5" width="11" height="1.8" rx=".9" opacity=".35" style={cut} />
      <g className="fx-beam">
        <circle cx="58.5" cy="33.5" r="7" fill={`url(#${halo})`} />
        <circle cx="14" cy="34" r="8" fill={`url(#${halo})`} />
      </g>
      <g className="fx-lamp">
        <circle cx="14" cy="34" r="4" style={lamp} />
        <circle cx="14" cy="34" r="4" fill="none" strokeWidth="1.1" style={{ stroke: "var(--brand-drum)" }} />
        <circle cx="58.5" cy="33.5" r="2.4" style={lamp} />
      </g>
    </svg>
  );
}
