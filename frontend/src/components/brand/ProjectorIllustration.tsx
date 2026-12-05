import illustration from "../../assets/brand/projector-illustration.svg?raw";

/**
 * The projector line art from design/brand (brand.md §3), inlined so the theme's
 * --brand-* tokens colour it and the .fx-lamp / .fx-beam groups can animate.
 * For big moments only: Back in a moment, 404, What's new, sign-in.
 */
export default function ProjectorIllustration({
  className = "",
  width = 220,
}: {
  className?: string;
  width?: number;
}) {
  return (
    <span
      className={`projector-illustration ${className}`.trim()}
      style={{ display: "inline-block", width, lineHeight: 0 }}
      aria-hidden="true"
      data-testid="projector-illustration"
      dangerouslySetInnerHTML={{ __html: illustration }}
    />
  );
}
