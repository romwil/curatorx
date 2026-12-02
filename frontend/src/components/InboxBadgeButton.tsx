import { Link } from "react-router-dom";
import { formatUnreadBadge } from "../lib/recommendationInbox.js";
import { ROUTES } from "../lib/backNav.js";

type InboxBadgeButtonProps = {
  unreadCount?: number;
  to?: string;
  className?: string;
  active?: boolean;
};

/**
 * The shell's Inbox bell. An amber dot shows when anything is unread; the
 * count is in the accessible name. Navigates to /inbox.
 */
export default function InboxBadgeButton({
  unreadCount = 0,
  to = ROUTES.inbox,
  className = "shell-icon-button",
  active = false,
}: InboxBadgeButtonProps) {
  const badge = formatUnreadBadge(unreadCount);
  return (
    <Link
      to={to}
      className={`${className}${active ? " is-active" : ""}`.replace(" is-active is-active", " is-active")}
      data-testid="topbar-inbox-button"
      aria-label={badge ? `Inbox, ${unreadCount} unread` : "Inbox"}
      aria-current={active ? "page" : undefined}
    >
      <span className="material-symbols-outlined" aria-hidden="true">
        notifications
      </span>
      {badge ? <span className="shell-dot" data-testid="topbar-inbox-badge" aria-hidden="true" /> : null}
    </Link>
  );
}
