import { expect, test, type Page } from "@playwright/test";
import { mockAuthUser, mockCuratorApis, mockFeatures, resetMockCertifications } from "./fixtures/api-mocks";

// The bell panel (design/specs/system.md §1): "For you" and, for the owner,
// "Activity"; Mark all read; Approve / Decline on an access request.

const DESKTOP = { width: 1440, height: 900 };

type Viewer = { id: string; display_name: string; role: string };
const OWNER: Viewer = { id: "owner-1", display_name: "Owner", role: "owner" };
const MEMBER: Viewer = { id: "member-1", display_name: "Member", role: "member" };

const ITEMS = [
  {
    id: "n-access",
    kind: "access-request",
    title: "Placeholder wants to join",
    body: "They asked from the sign-in page.",
    related_id: 7,
    created_at: 1_700_000_000,
  },
  {
    id: "n-share",
    kind: "recommendation",
    title: "Avery recommends a film",
    from_display_name: "Avery",
    created_at: 1_699_999_000,
  },
];

async function signIn(page: Page, viewer: Viewer) {
  await mockFeatures(page, { multi_user_enabled: true });
  await mockAuthUser(page, { ...viewer, ui_new_look: true } as never);
}

async function mockInbox(page: Page) {
  const calls = { read: [] as unknown[], approved: [] as string[] };
  let unread = true;
  await page.route("**/api/notifications/read", async (route) => {
    calls.read.push(route.request().postDataJSON());
    unread = false;
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.route("**/api/notifications?**", async (route) => {
    const items = ITEMS.map((item) => ({ ...item, read_at: unread ? null : 1_700_000_100 }));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items, count: items.length, total: items.length, unread_count: unread ? 2 : 0, kinds: [] }),
    });
  });
  await page.route("**/api/admin/access-requests/*/approve", async (route) => {
    calls.approved.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.route("**/api/jobs", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });
  await page.route("**/api/admin/scheduled-tasks", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          { name: "subtitle_fetch", description: "Fetch subtitles", running: true, progress: { current: 3, total: 12 } },
          { name: "backup", description: "Back up", last_status: "failed", last_finished_at: Date.now() / 1000 - 60, quarantine: { last_error: "Disk full" } },
        ],
      }),
    });
  });
  return calls;
}

test.describe("Bell panel", () => {
  test.beforeEach(async ({ page }) => {
    resetMockCertifications();
    await mockCuratorApis(page);
    await page.setViewportSize(DESKTOP);
  });

  test("owner: For you lists updates, Approve answers the request, Mark all read clears", async ({ page }) => {
    await signIn(page, OWNER);
    const calls = await mockInbox(page);
    await page.goto("/explore");

    await page.getByTestId("topbar-inbox-button").click();
    const panel = page.getByTestId("bell-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("bell-item")).toHaveCount(2);
    await expect(panel.getByTestId("bell-item").first()).toContainText("Placeholder wants to join");

    await panel.getByTestId("bell-approve").click();
    await expect.poll(() => calls.approved.length).toBe(1);
    expect(calls.approved[0]).toContain("/admin/access-requests/7/approve");

    await panel.getByTestId("bell-mark-all").click();
    await expect.poll(() => calls.read.length).toBeGreaterThan(0);
    await expect(page.getByTestId("topbar-inbox-badge")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("owner: Activity shows running work and what needs you", async ({ page }) => {
    await signIn(page, OWNER);
    await mockInbox(page);
    await page.goto("/explore");

    await page.getByTestId("topbar-inbox-button").click();
    await page.getByTestId("bell-tab-activity").click();
    const activity = page.getByTestId("bell-activity");
    await expect(activity.getByTestId("bell-job-running")).toContainText("Fetch subtitles");
    await expect(activity.getByTestId("bell-job-needsYou")).toContainText("Disk full");
  });

  test("member: no Activity tab and no Approve", async ({ page }) => {
    await signIn(page, MEMBER);
    await mockInbox(page);
    await page.goto("/explore");

    await page.getByTestId("topbar-inbox-button").click();
    await expect(page.getByTestId("bell-panel")).toBeVisible();
    await expect(page.getByTestId("bell-tab-activity")).toHaveCount(0);
    await expect(page.getByTestId("bell-approve")).toHaveCount(0);
  });
});
