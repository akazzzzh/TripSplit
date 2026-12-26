import { test, expect } from "@playwright/test";
test("Home spotlight targets Home navigation and greeting is larger", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try without an account" }).click();
  await page.locator("#onboarding-name").fill("Akash");
  await page.locator("#onboarding-name-form button").click();
  const home = await page.locator('.sidebar a[href="/"]').nth(1).boundingBox(),
    spot = await page.locator(".tour-spotlight").boundingBox();
  expect(Math.abs(spot.x - (home.x - 5))).toBeLessThan(2);
  expect(Math.abs(spot.y - (home.y - 5))).toBeLessThan(2);
  expect(spot.width).toBeLessThan(250);
  await page.getByRole("button", { name: "Skip tour", exact: true }).click();
  expect(
    await page
      .locator(".personal-greeting")
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(28);
});
test("Start, end and first-month fields use theme calendars with no native blue segments", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("tripsplit-guest", "1");
    localStorage.setItem("tripsplit-demo", "1");
  });
  await page.goto("/groups/new");
  for (const id of ["starts-on", "ends-on"]) {
    await page.locator(`[data-calendar-for="${id}"]`).click();
    await expect(page.locator(".trip-calendar")).toBeVisible();
    await expect(page.locator("#" + id)).toBeHidden();
    await page
      .locator(".trip-calendar [data-cal-value]")
      .filter({ hasText: "15" })
      .click();
    await expect(
      page.locator(`[data-calendar-for="${id}"] span`),
    ).toContainText("-15");
  }
  await page.getByRole("button", { name: "Flat / Home", exact: true }).click();
  await page.locator("[data-calendar-for=starts-on]").click();
  await expect(page.locator(".month-grid")).toBeVisible();
  await page.locator(".month-grid button").first().click();
  await expect(
    page.locator("[data-calendar-for=starts-on] span"),
  ).toContainText("-01");
  await page.screenshot({ path: "test-results/theme-calendar.png" });
});
