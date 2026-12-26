import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE:", m.text());
});
await page.goto("http://localhost:3000");
await page.waitForTimeout(1800);
await page.screenshot({
  path: "test-results/home-desktop.png",
  fullPage: true,
});
console.log("TITLE:", await page.title());
console.log("BODY:", (await page.locator("body").innerText()).slice(0, 1800));
const link = page.locator(".side-groups a").first();
await link.click();
await page.screenshot({
  path: "test-results/group-desktop.png",
  fullPage: true,
});
console.log("GROUP:", await page.title());
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({
  path: "test-results/group-mobile.png",
  fullPage: true,
});
await browser.close();
