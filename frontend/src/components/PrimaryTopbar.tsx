import type { ComponentProps } from "react";
import ShellTopbar from "./ShellTopbar";
import ClassicTopbar from "./classic/PrimaryTopbar";
import { useNewLook } from "../hooks/useNewLook";
import HouseholdBanner from "./HouseholdBanner";

/**
 * The top bar. The app shell (design/specs/app-shell.md) when the profile's
 * "New look" switch is on; otherwise the classic bar, unchanged. A household
 * message banner (design/specs/system.md §3) sits under either.
 */
export default function PrimaryTopbar(props: ComponentProps<typeof ShellTopbar> & ComponentProps<typeof ClassicTopbar>) {
  const newLook = useNewLook();
  const signedIn = props.authReady !== false;
  return (
    <>
      {newLook ? <ShellTopbar {...props} /> : <ClassicTopbar {...props} />}
      <HouseholdBanner enabled={signedIn} classic={!newLook} />
    </>
  );
}
