import { Link } from "react-router-dom";
import BrandLamp from "../BrandLamp";
import { agentPulseTitle, projectionistBrandAriaLabel } from "../../lib/agentPulse.js";

type LampGlyphProps = {
  pulse: string;
  statusLabel: string;
};

/**
 * Clickable Projectionist wordmark for the chat top bar.
 * The booth-projector mark's lamp reflects agent activity (idle / thinking / error).
 */
function LampGlyph({ pulse, statusLabel }: LampGlyphProps) {
  return (
    <span
      className={`projectionist-brand-lamp agent-pulse-lamp ${pulse}`}
      title={statusLabel}
      aria-hidden="true"
      data-testid="projectionist-brand-lamp"
    >
      <BrandLamp pulse={pulse} />
    </span>
  );
}

type ProjectionistBrandProps = {
  pulse?: string;
  chatError?: string;
  homeTo?: string;
};

export default function ProjectionistBrand({
  pulse = "idle",
  chatError = "",
  homeTo = "/",
}: ProjectionistBrandProps) {
  const statusLabel = agentPulseTitle(pulse, chatError);
  const ariaLabel = projectionistBrandAriaLabel(pulse, chatError);

  return (
    <Link
      to={homeTo}
      className="projectionist-brand app-topbar-titles"
      aria-label={ariaLabel}
      data-testid="projectionist-brand"
    >
      <h1 className="projectionist-brand-wordmark">
        Projectionist
        <LampGlyph pulse={pulse} statusLabel={statusLabel} />
      </h1>
    </Link>
  );
}
