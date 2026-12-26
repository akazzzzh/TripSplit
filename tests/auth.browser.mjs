import { test, expect } from "@playwright/test";
test("New visitor sees Google sign-in with no email input and a TripSplit panel", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/signin/);
  await expect(page.locator("input[type=email]")).toHaveCount(0);
  const button = page.locator(".google-signin-frame");
  await expect(button).toBeVisible();
  expect(
    await button.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(244, 237, 224)");
  await page.getByRole("button", { name: "Try without an account" }).click();
  await page.locator("#onboarding-name").fill("Test user");
  await page.locator("#onboarding-name-form button").click();
  await page.getByRole("button",{name:"Skip tour",exact:true}).click();
  await expect(page.locator(".sidebar")).toBeVisible();
  await page.goto("/settings");
  await expect(
    page.getByRole("button", { name: "Delete account", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
});
