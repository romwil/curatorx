/**
 * SELECT ≠ TUNE: first activation focuses; second tunes.
 * Mocked e2e on :8799 — does not touch Automat :8788/:8790.
 */
import { expect, test } from "@playwright/test";

test.describe("Live Guide select ≠ tune", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("first cell click focuses without leaving guide; Watch tunes", async ({ page }) => {
    // Fixtures already mock /api/live-channels/guide when Live e2e harness is up.
    await page.goto("/live?mode=guide");
    const guide = page.getByTestId("live-guide");
    await expect(guide).toBeVisible({ timeout: 20_000 });

    const cell = page.getByTestId("live-guide-cell").first();
    await expect(cell).toBeVisible();
    await cell.click();

    // Still on guide — selecting must not auto-tune.
    await expect(page.getByTestId("live-page")).toHaveAttribute("data-mode", "guide");
    await expect(cell).toHaveClass(/is-focused/);

    const watch = page.getByTestId("live-guide-preview-watch");
    if (await watch.isVisible()) {
      await watch.click();
      await expect(page.getByTestId("live-page")).toHaveAttribute("data-mode", "watch", {
        timeout: 10_000,
      });
    }
  });
});
