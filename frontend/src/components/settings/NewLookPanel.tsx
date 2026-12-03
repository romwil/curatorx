import { useState } from "react";
import SettingsPanel from "./SettingsPanel";
import { useAuthGate } from "../UserMenu";
import { useNewLook, useSetNewLook } from "../../hooks/useNewLook";

/**
 * Settings → Profile: the "New look" switch. Owner-only to start; off by
 * default. It saves to this profile at once and switches the page over.
 */
export default function NewLookPanel() {
  const { isOwner, authReady } = useAuthGate({ redirect: false });
  const on = useNewLook();
  const setNewLook = useSetNewLook();
  const [saving, setSaving] = useState(false);
  // Shown at once; the save then switches the page, or the box goes back.
  const [pending, setPending] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  if (!authReady || !isOwner) return null;

  return (
    <SettingsPanel
      title="New look"
      lead="Try the redesigned Projectionist as it is built. Only you see it; turn it off here or from your account menu."
      testId="new-look-panel"
    >
      <label className="settings-toggle-row">
        <input
          type="checkbox"
          checked={pending ?? on}
          disabled={saving}
          data-testid="new-look-toggle"
          onChange={async (event) => {
            const next = event.target.checked;
            setSaving(true);
            setPending(next);
            setError("");
            try {
              await setNewLook(next);
            } catch {
              setError("Couldn't save. Try again.");
            } finally {
              setSaving(false);
              setPending(null);
            }
          }}
        />
        <span>Use the new look</span>
      </label>
      {error ? (
        <p className="status status-error" data-testid="new-look-error">
          {error}
        </p>
      ) : null}
    </SettingsPanel>
  );
}
