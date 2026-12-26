import { test, expect } from "@playwright/test";
test("Equal default, dynamic title, custom amount validation and mode preservation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("tripsplit-guest", "1");
    localStorage.setItem("tripsplit-demo", "1");
  });
  await page.goto("/groups/new");
  await page.locator("#group-name").fill("Five");
  await page.locator("#group-people").fill("jayesh, rahul, pavin, kishore, ");
  await page.getByRole("button", { name: "Create Five", exact: true }).click();
  const group = page.url();
  await page.goto(group + "/add");
  await expect(
    page.getByRole("button", { name: "Equally", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-field=text]").fill("600");
  await expect(page.locator("#expense-heading")).toHaveText("Add expense");
  await expect(page.locator("[data-editor=save]")).toBeEnabled();
  await expect(page.locator(".split-result")).toHaveText([
    "₹120",
    "₹120",
    "₹120",
    "₹120",
    "₹120",
  ]);
  await page.locator("#payer").selectOption("jayesh");
  await page.getByRole("button", { name: "Amounts", exact: true }).click();
  await expect(page.locator(".split-result")).toHaveCount(0);
  await page.locator("[data-field=value][data-name=You]").fill("100");
  await expect(page.locator(".panel-foot .status")).toContainText(
    "Still to split: ₹20",
  );
  await expect(page.locator("[data-editor=save]")).toBeDisabled();
  await page.getByRole("button", { name: "Percent", exact: true }).click();
  await expect(page.locator("[data-editor=save]")).toBeEnabled();
  await page.getByRole("button", { name: "Shares", exact: true }).click();
  await expect(page.locator("[data-field=value]")).toHaveCount(5);
  await expect(page.locator("[data-field=value]").first()).toHaveValue("1");
  await page.getByRole("button", { name: "Amounts", exact: true }).click();
  await expect(page.locator("[data-field=value][data-name=You]")).toHaveValue(
    "100",
  );
  await page.getByRole("button", { name: "Give the rest to kishore" }).click();
  await expect(page.locator("[data-field=value][data-name=You]")).toHaveValue(
    "100",
  );
  await expect(page.locator("[data-editor=save]")).toBeEnabled();
  await page.getByRole("button", { name: "Equally", exact: true }).click();
  await page.locator("[data-field=text]").fill("600 food");
  await expect(page.locator("#expense-heading")).toHaveText("Food");
  await page.locator("[data-editor=save]").click();
  await expect(page.locator("#overlay")).toBeEmpty();
});
