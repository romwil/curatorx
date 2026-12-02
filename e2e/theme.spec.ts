import { expect, test } from "@playwright/test";
import { openAccountMenu } from "./fixtures/helpers";
import { mockAuthUser, mockCuratorApis, mockFeatures, resetMockCertifications } from "./fixtures/api-mocks";

test.describe("Theme chrome", () => {
  test.beforeEach(async ({ page }) => {
    resetMockCertifications();
    await mockCuratorApis(page);
  });

  test("Lights in the account menu sets data-theme on document", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("projectionist.ui_theme", "lights_up");
    });
    await page.route("**/api/auth/me", async (route) => {
      if (route.request().method() === "PATCH") {
        const body = route.request().postDataJSON() as { ui_theme?: string };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            authenticated: true,
            user: {
              id: "bootstrap-owner",
              display_name: "Owner",
              role: "owner",
              ui_theme: body.ui_theme || "lights_up",
              ui_font_size: "medium",
            },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          user: {
            id: "bootstrap-owner",
            display_name: "Owner",
            role: "owner",
            ui_theme: "lights_up",
            ui_font_size: "medium",
          },
        }),
      });
    });

    await page.goto("/chat");
    await page.getByTestId("composer-input").waitFor();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "lights-up");

    // Account menu → Lights: Down, then Up. The choice is saved to the profile.
    const saved: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/auth/me") && request.method() === "PATCH") {
        saved.push(String((request.postDataJSON() as { ui_theme?: string }).ui_theme));
      }
    });
    const menu = await openAccountMenu(page);
    await expect(menu.getByTestId("account-menu-theme-up")).toHaveAttribute("aria-checked", "true");
    await menu.getByTestId("account-menu-theme-down").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "lights-down");
    await expect(menu.getByTestId("account-menu-theme-down")).toHaveAttribute("aria-checked", "true");

    await menu.getByTestId("account-menu-theme-up").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "lights-up");
    await expect.poll(() => saved).toEqual(["lights_down", "lights_up"]);
  });

  test("profile menu stays clickable above workspace", async ({ page }) => {
    await mockFeatures(page, { multi_user_enabled: true });
    await mockAuthUser(page, {
      id: "user-1",
      display_name: "Test User",
      role: "owner",
      ui_theme: "lights_down",
      ui_font_size: "medium",
    });
    await page.goto("/chat");
    await page.getByTestId("composer-input").waitFor();

    const menu = await openAccountMenu(page);
    await expect(menu.getByTestId("account-menu-signout")).toBeVisible();
    // The menu sits above the workspace: its rows take the click.
    await menu.getByTestId("account-menu-settings").click();
    await expect(page).toHaveURL(/\/settings/);
  });

  test("explore icon navigates to explore shell", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/chat");
    await page.getByTestId("composer-input").waitFor();
    const explore = page.getByTestId("topbar-explore-link");
    await expect(explore).toBeVisible();
    await explore.click();
    await expect(page.getByTestId("explore-page")).toBeVisible();
    await expect(page.getByTestId("explore-section-recently-added")).toBeVisible();
    await expect(page.getByTestId("explore-hub-related-titles")).toBeVisible();
    await expect(page.getByTestId("explore-recently-added-rail")).toBeVisible();
    await expect(page.getByTestId("explore-pulse-grid")).toBeVisible();
  });
});
