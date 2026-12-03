import { useNewLook } from "../hooks/useNewLook";
import LibraryBrowsePage from "./LibraryBrowsePage";
import SearchPageNew from "./SearchPageNew";

/**
 * Search is the top-level collection search surface.
 * Under the "New look" switch it renders the query-first Search surface;
 * otherwise it preserves the classic LibraryBrowsePage behavior untouched.
 */
export default function SearchPage() {
  const newLook = useNewLook();
  return newLook ? <SearchPageNew /> : <LibraryBrowsePage />;
}
