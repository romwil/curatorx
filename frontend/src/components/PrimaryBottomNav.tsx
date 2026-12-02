import ShellBottomNav from "./ShellBottomNav";
import ClassicBottomNav from "./classic/PrimaryBottomNav";
import { useNewLook } from "../hooks/useNewLook";

/** The phone bottom bar: five tabs with the new look, the classic bar otherwise. */
export default function PrimaryBottomNav() {
  const newLook = useNewLook();
  return newLook ? <ShellBottomNav /> : <ClassicBottomNav />;
}
