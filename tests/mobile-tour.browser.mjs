import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

async function prepare(context) {
  await context.route('**/api/**', route => route.fulfill({ json: { groups: [] } }));
  await context.addInitScript(() => {
    if (sessionStorage.getItem('tour-fixture')) return;
    sessionStorage.setItem('tour-fixture', '1');
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify({ groups: [], queue: [], activity: [], profile: { name: 'Akash', theme: 'dark', nameConfirmed: true, tourCompleted: false } }));
  });
}

const steps = [['Home', '/'], ['Groups', '/groups'], ['Activity', '/activity'], ['More', '/settings']];

async function mobileStep(page, index) {
  await expect(page.locator('.tour-label strong')).toHaveText(steps[index][0]);
  await expect(page.locator('.tour-label')).toContainText(`Step ${index + 1} of 4`);
  const tab = await page.locator(`.mobile-nav a[href="${steps[index][1]}"]`).boundingBox();
  const spot = await page.locator('.tour-spotlight').boundingBox();
  const card = await page.locator('.tour-card').boundingBox();
  const { width, height } = page.viewportSize();
  expect(spot.width, 'Highlight just the named tab, not the whole navigation').toBeLessThanOrEqual(tab.width + 10);
  expect(tab.x + tab.width / 2).toBeGreaterThan(spot.x);
  expect(tab.x + tab.width / 2).toBeLessThan(spot.x + spot.width);
  expect(spot.x).toBeGreaterThanOrEqual(4);
  expect(spot.y).toBeGreaterThanOrEqual(4);
  expect(spot.x + spot.width).toBeLessThanOrEqual(width - 4);
  expect(spot.y + spot.height).toBeLessThanOrEqual(height - 4);
  expect(card.x).toBeGreaterThanOrEqual(16);
  expect(card.y).toBeGreaterThanOrEqual(16);
  expect(card.x + card.width).toBeLessThanOrEqual(width - 16);
  expect(card.y + card.height).toBeLessThanOrEqual(spot.y - 8);
  expect(await page.locator('.tour-card').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test.describe('mobile tour', () => {
  test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 768, height: 1024 }, { width: 640, height: 360 }]) {
    test(`all four steps, Back and completion work at ${viewport.width}x${viewport.height}`, async ({ page, context }, testInfo) => {
      await page.setViewportSize(viewport);
      await prepare(context);
      await page.goto('/');
      await expect(page.locator('.tour-card')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (let i = 0; i < steps.length; i++) {
        await mobileStep(page, i);
        if (i === 1) {
          await page.getByRole('button', { name: 'Back', exact: true }).tap();
          await mobileStep(page, 0);
          await page.getByRole('button', { name: 'Next', exact: true }).tap();
          await mobileStep(page, 1);
          if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('mobile-tour-groups.png') });
        }
        const next = page.getByRole('button', { name: i === 3 ? 'Start using TripSplit' : 'Next', exact: true });
        await next.scrollIntoViewIfNeeded();
        const box = await next.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        await next.tap();
      }
      await expect(page.locator('#overlay')).toBeEmpty();
      expect(await page.locator('#app').evaluate(el => el.inert)).toBe(false);
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tripsplit-v1')).profile.tourCompleted)).toBe(true);
      await page.locator('.mobile-nav a[href="/groups"]').tap();
      await expect(page).toHaveURL(/\/groups$/);
      await page.reload();
      await expect(page.locator('#main')).toBeVisible();
      await expect(page.locator('.tour-card')).toHaveCount(0);
    });
  }

  test('spotlight follows rotation and viewport changes without resetting the step', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(context);
    await page.goto('/');
    await page.getByRole('button', { name: 'Next', exact: true }).tap();
    const card = await page.locator('.tour-card').elementHandle();
    for (const viewport of [{ width: 412, height: 915 }, { width: 640, height: 360 }, { width: 360, height: 800 }]) {
      await page.setViewportSize(viewport);
      await expect.poll(async () => Math.round((await page.locator('.tour-spotlight').boundingBox()).width)).toBeLessThan(viewport.width / 2);
      await mobileStep(page, 1);
      expect(await card.evaluate(el => el.isConnected), 'Resizing must not remount the mobile dialog or steal focus').toBe(true);
    }
    await page.getByRole('button', { name: 'Skip tour', exact: true }).tap();
    await expect(page.locator('#overlay')).toBeEmpty();
    await page.reload();
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('.tour-card')).toHaveCount(0);
  });

  test('a new mobile guest can complete the live name prompt and tour', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/signin');
    await page.getByRole('button', { name: 'Try without an account', exact: true }).tap();
    await page.locator('#onboarding-name').fill('Mobile tour guest');
    await page.locator('#onboarding-name-form button').tap();
    await page.evaluate(() => document.fonts.ready);
    for (let i = 0; i < 4; i++) {
      await expect(page.locator('.tour-card')).toBeVisible();
      await mobileStep(page, i);
      await page.getByRole('button', { name: i === 3 ? 'Start using TripSplit' : 'Next', exact: true }).tap();
    }
    await expect(page.locator('#overlay')).toBeEmpty();
    await page.reload();
    await expect(page.locator('.mobile-greeting')).toContainText('Mobile');
    await expect(page.locator('.tour-card')).toHaveCount(0);
  });
});

for (const width of [1280, 1440]) {
  test(`desktop tour stays identical to the approved version at ${width}px`, async ({ browser }) => {
    const approved = [];
    for (const baseline of [true, false]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await prepare(context);
      if (baseline) for (const file of ['app/app.mjs', 'app/styles.css']) {
        const body = execFileSync('git', ['show', `HEAD:${file}`]);
        await context.route(new RegExp(`/${file.replaceAll('.', '\\.')}([?].*)?$`), route => route.fulfill({ body, contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript' }));
      }
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:3100/');
      await expect(page.locator('.tour-card')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (let i = 0; i < 4; i++) {
        const snapshot = await page.evaluate(() => [...document.querySelectorAll('.tour-card, .tour-card *, .tour-spotlight')].map(el => {
          const r = el.getBoundingClientRect(), css = getComputedStyle(el);
          return { html: el.innerHTML, rect: [r.x, r.y, r.width, r.height], font: css.font, color: css.color, padding: css.padding, display: css.display, background: css.backgroundColor };
        }));
        if (baseline) approved.push(snapshot); else expect(snapshot).toEqual(approved[i]);
        await page.getByRole('button', { name: i === 3 ? 'Start using TripSplit' : 'Next', exact: true }).click();
      }
      await context.close();
    }
  });
}
