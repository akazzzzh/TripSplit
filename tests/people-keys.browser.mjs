import { test, expect } from "@playwright/test";
test("Space separates people and Enter finishes without submitting", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("tripsplit-guest", "1");
    localStorage.setItem("tripsplit-demo", "1");
  });
  await page.goto("/groups/new");
  await expect(page.locator("label[for=group-people]")).toHaveText("People");
  await page.locator("#group-name").fill("People test");
  const input = page.locator("#group-people");
  await input.fill("Akash");
  await input.press("Space");
  await expect(input).toHaveValue("Akash, ");
  await input.press("Space");
  await expect(input).toHaveValue("Akash, ");
  await input.pressSequentially("Tara");
  await input.press("Enter");
  await expect(input).toHaveValue("Akash, Tara");
  await expect(page).toHaveURL(/groups\/new/);
  await expect(page.locator("#people-suggestions")).toBeHidden();
  await expect(input).not.toBeFocused();
});
