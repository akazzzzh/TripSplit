import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
  }),
  page = await browser.newPage();
await page.addInitScript(() => {
  localStorage.setItem("tripsplit-guest", "1");
  localStorage.setItem("tripsplit-demo", "1");
});
await page.goto("http://127.0.0.1:3000");
await page.waitForSelector(".side-groups a");
const id = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("tripsplit-v1")).groups.find(
        (g) => g.name === "Krabi",
      ).id,
  ),
  cases = [];
try {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:3000/g/" + id + "/add");
    await page.locator("[data-field=text]").fill("Dinner 600 INR");
    for (const mode of ["Equally", "Amounts", "Percent", "Shares"]) {
      await page.getByRole("button", { name: mode, exact: true }).click();
      const exclude = page.getByRole("checkbox", {
        name: "Exclude Tara",
        exact: true,
      });
      await exclude.focus();
      await exclude.press("Space");
      const include = page.getByRole("checkbox", {
        name: "Include Tara",
        exact: true,
      });
      if ((await include.getAttribute("aria-checked")) !== "false")
        throw Error("Checkbox exclusion state mismatch");
      await include.focus();
      await include.press("Space");
      if (
        (await page
          .getByRole("checkbox", { name: "Exclude Tara", exact: true })
          .getAttribute("aria-checked")) !== "true"
      )
        throw Error("Checkbox inclusion state mismatch");
      for (const theme of ["dark", "light"]) {
        await page.evaluate(
          (t) => (document.documentElement.dataset.theme = t),
          theme,
        );
        const observed = await page.evaluate(() => ({
          width: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        if (observed.scrollWidth > observed.clientWidth + 1)
          throw Error(JSON.stringify({ width, mode, theme, ...observed }));
        cases.push({
          title: `Expense panel ${mode}, ${theme}, ${width}px`,
          status: "passed",
          observed,
        });
      }
    }
  }
  await writeFile("qa/edge-results.json", JSON.stringify(cases, null, 2));
  console.log(cases.length + " narrow-screen split/theme checks passed");
} finally {
  await browser.close();
}
