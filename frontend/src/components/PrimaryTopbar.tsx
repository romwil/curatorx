import type { ComponentProps } from "react";
import ShellTopbar from "./ShellTopbar";
import ClassicTopbar from "./classic/PrimaryTopbar";
import { useNewLook } from "../hooks/useNewLook";

/**
 * The top bar. The app shell (design/specs/app-shell.md) when the profile's
 * "New look" switch is on; otherwise the classic bar, unchanged.
 */
export default function PrimaryTopbar(props: ComponentProps<typeof ShellTopbar> & ComponentProps<typeof ClassicTopbar>) {
  const newLook = useNewLook();
  return newLook ? <ShellTopbar {...props} /> : <ClassicTopbar {...props} />;
}
