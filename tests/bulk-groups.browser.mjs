import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => (localStorage.setItem("tripsplit-guest", "1"),localStorage.setItem("tripsplit-demo","1")));
});
test("Group selection cancels, selects all, deletes and survives reload", async ({
  page,
}) => {
  await page.goto("/groups");
  await page.getByRole("button", { name: "Delete group", exact: true }).click();
  await expect(page.locator("[data-select-group]")).toHaveCount(4);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator("[data-select-group]")).toHaveCount(0);
  await page.getByRole("button", { name: "Delete group", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-select-group]")).toHaveCount(0);
  await page.getByRole("button", { name: "Delete group", exact: true }).click();
  await page.locator("[data-select-group]").first().click();
  await page.locator("[data-select-group]").nth(1).click();
  await expect(
    page.getByRole("button", { name: "Delete (2)", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Select all" }).click();
  await expect(
    page.getByRole("button", { name: "Delete (4)", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Delete (4)", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete 4 groups", exact: true })
    .click();
  await expect(page.locator(".group-card")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".group-card")).toHaveCount(0);
});
test("Batch deletion offers Undo", async ({ page }) => {
  await page.goto("/groups");
  await page.getByRole("button", { name: "Delete group", exact: true }).click();
  await page.locator("[data-select-group]").first().click();
  await page.getByRole("button", { name: "Delete (1)", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete 1 groups", exact: true })
    .click();
  await expect(page.locator(".group-card")).toHaveCount(3);
  await page.locator("#toast button").click();
  await expect(page.locator(".group-card")).toHaveCount(4);
});
