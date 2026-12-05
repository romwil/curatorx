import { useNewLook } from "../hooks/useNewLook";
import App from "../App";
import ChatFullPage from "./ChatFullPage";

/**
 * Full-page Ask the curator route (/chat).
 * Under the "New look" switch it renders the 3-column ChatFullPage screen;
 * otherwise it preserves the classic App chat workspace untouched.
 */
export default function ChatPage() {
  const newLook = useNewLook();
  return newLook ? <ChatFullPage /> : <App />;
}
