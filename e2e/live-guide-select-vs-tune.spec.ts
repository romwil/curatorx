/**
 * SELECT ≠ TUNE: first activation focuses; Watch tunes.
 * Mocked e2e on :8799 — does not touch Automat :8788/:8790.
 */
import { expect, test } from "@playwright/test";
import {
  mockCuratorApis,
  mockFeatures,
  mockLiveChannelsHousehold,
  resetMockCertifications,
} from "./fixtures/api-mocks";

test.describe("Live Guide select ≠ tune", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test.beforeEach(async ({ page }) => {
    resetMockCertifications();
    await mockCuratorApis(page);
    await mockFeatures(page, { live_channels_enabled: true, live_channels_ready: true });
    await mockLiveChannelsHousehold(page, { enabled: true, ready: true });
  });

  test("first cell click focuses without leaving guide; Watch tunes", async ({ page }) => {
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
    await expect(watch).toBeVisible({ timeout: 5_000 });
    await watch.click();
    await expect(page.getByTestId("live-page")).toHaveAttribute("data-mode", "watch", {
      timeout: 10_000,
    });
  });
});
