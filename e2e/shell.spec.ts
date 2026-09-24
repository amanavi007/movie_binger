import { expect, test } from "@playwright/test";

test("a new visitor becomes a guest and sees tonight's pick", async ({ page }) => {
  await page.goto("/");
  const marquee = page.getByRole("status").filter({ hasText: "Tonight's pick" });
  await expect(marquee).toBeVisible({ timeout: 20_000 });
  await expect(marquee.getByRole("heading", { level: 2 })).toContainText(/Fixture Film/i);
});

test("navigation adapts to the viewport", async ({ page, isMobile }) => {
  await page.goto("/library");
  const primaryNavs = page.getByRole("navigation", { name: "Primary" });
  if (isMobile) {
    await expect(primaryNavs.last()).toBeVisible();
    await expect(page.getByRole("link", { name: /Library/ }).last()).toHaveAttribute("aria-current", "page");
  } else {
    await expect(page.locator("header").getByRole("navigation", { name: "Primary" })).toBeVisible();
  }
});

test("watchlist toggle persists across reloads", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "+ Watchlist" }).first();
  await expect(toggle).toBeEnabled({ timeout: 20_000 });
  await toggle.click();
  await expect(page.getByRole("button", { name: "✓ On watchlist" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "✓ On watchlist" }).first()).toBeVisible({ timeout: 20_000 });
});

test("PWA manifest and offline page are served", async ({ request, page }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", theme_color: "#0b0a0d" });
  expect((await request.get("/icons/maskable-512")).headers()["content-type"]).toContain("image/png");
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "The projector's off" })).toBeVisible();
});
