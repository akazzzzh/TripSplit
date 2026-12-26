import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';
import sharp from 'sharp';

async function samePixels(before, after) {
  if (before.equals(after)) return true;
  const a = await sharp(before).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(after).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return false;
  // Allow only tiny Chromium antialiasing noise. Geometry, text, colors and
  // every other recorded style must still match exactly before this check.
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = Math.max(...[0, 1, 2, 3].map(channel => Math.abs(a.data[i + channel] - b.data[i + channel])));
    if (delta && (++changed > 10 || delta > 32)) return false;
  }
  return true;
}

// Compare the approved, committed UI with the working tree without updating snapshots.
for (const width of [769, 1280, 1440]) {
  test(`mobile fixes leave desktop pixels and typing unchanged at ${width}px`, async ({ browser }, testInfo) => {
    test.setTimeout(90000);
    const screenshots = new Map();
    const layouts = new Map();
    const groups = seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8')));
    for (const baseline of [true, false]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block' });
      await context.route('**/api/**', route => route.fulfill({ json: { groups } }));
      if (baseline) for (const file of ['app/app.mjs', 'app/panels.mjs', 'app/styles.css', 'app/views.mjs', 'app/expense.mjs']) {
        const body = execFileSync('git', ['show', `HEAD:${file}`]);
        await context.route(new RegExp(`/${file.replaceAll('.', '\\.')}([?].*)?$`), route => route.fulfill({ body, contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript' }));
      }
      await context.addInitScript(groups => {
        localStorage.setItem('tripsplit-guest', '1');
        localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, queue: [], activity: [], profile: { name: 'VH', theme: 'dark', tourCompleted: true } }));
      }, groups);
      const page = await context.newPage();
      await page.clock.install({ time: new Date('2026-12-26T07:00:00Z') });
      const routes = ['/', '/groups', '/activity', '/settings', '/groups/new', '/g/krabi', '/g/krabi/balances', '/g/krabi/settle', '/g/krabi/add', '/g/krabi/e/flights'];
      for (const route of routes) {
        await page.goto(`http://127.0.0.1:3100${route}`);
        await expect(page.locator('#main')).toBeVisible();
        if (route === '/settings') await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));

        if (route.endsWith('/add') || route.includes('/e/')) await expect(page.getByRole('dialog')).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (const img of document.images) img.loading = 'eager';
          await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
        });
        // Chromium can resample the same tiny thumbnail differently after a
        // larger copy was decoded. Compare image source/style/geometry below;
        // mask just their bitmap contents for the otherwise exact pixel check.
        const png = await page.screenshot({ fullPage: true, animations: 'disabled', mask: [page.locator('img:visible')] });
        const layout = await page.evaluate(() => [...document.querySelectorAll('#app *, #overlay *')].filter(el => {
          const box = el.getBoundingClientRect();
          return box.width && box.height;
        }).map(el => {
          const box = el.getBoundingClientRect(), css = getComputedStyle(el);
          const properties = ['display','position','color','backgroundColor','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','padding','margin','border','borderRadius','gap','gridTemplateColumns','flexDirection','alignItems','justifyContent','overflow','objectFit','objectPosition','opacity','filter'];
          return { tag: el.tagName, text: el.childElementCount ? '' : el.textContent, image: el.currentSrc || '', box: [box.x, box.y, box.width, box.height], style: Object.fromEntries(properties.map(p => [p, css[p]])) };
        }));
        if (baseline) { screenshots.set(route, png); layouts.set(route, layout); }
        else {
          expect(layout, `${route} at ${width}px: every visible element must retain its geometry, text and styles`).toEqual(layouts.get(route));
          const matches = await samePixels(screenshots.get(route), png);
          if (!matches) {
            await testInfo.attach(`before ${route}`, { body: screenshots.get(route), contentType: 'image/png' });
            await testInfo.attach(`after ${route}`, { body: png, contentType: 'image/png' });
          }
          expect(matches, `${route} at ${width}px must remain visually identical`).toBe(true);
        }
      }
      await page.goto('http://127.0.0.1:3100/groups/new');
      const input = page.locator('#group-people');
      await input.fill('Akash');
      await input.evaluate(el => {
        el.value += ' ';
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ' ' }));
      });
      await expect(input).toHaveValue('Akash ');
      await input.press('Space');
      await expect(input).toHaveValue('Akash, ');
      await expect(page.locator('.mobile-people-done')).toBeHidden();
      await context.close();
    }
  });
}
