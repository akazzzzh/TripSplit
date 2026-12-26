import { chromium } from '@playwright/test';
import { seedGroups } from '../../app/seed.mjs';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
// With a local server on port 3100, run `node qa/mobile-redesign/capture.mjs before`
// for the committed baseline, then run the same command with `after`.
const phase = process.argv[2] || 'before';
mkdirSync('test-results/mobile-redesign', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const populated of [false, true]) {
  const groups = populated ? seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8'))) : [];
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/api/**', route => route.fulfill({ json: { groups } }));
  if (phase === 'before') for (const file of ['app/views.mjs', 'app/ui.mjs', 'app/styles.css']) {
    const body = execFileSync('git', ['show', 'HEAD:' + file]);
    await context.route('**/' + file, route => route.fulfill({ body, contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript' }));
  }
  await context.addInitScript(data => {
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify(data));
  }, { groups, queue: [], activity: [], profile: { name: 'VH', theme: 'dark', tourCompleted: true } });
  const page = await context.newPage();
  await page.clock.install({ time: new Date('2026-12-26T07:00:00Z') });
  for (const width of [1280, 1440, 390, 412, 768, 769]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:3100/');
    await page.locator('.home-hero').waitFor({ state: 'attached' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const img of document.images) img.loading = 'eager';
      await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    });
    await page.screenshot({ path: `test-results/mobile-redesign/${phase}-${populated ? 'groups' : 'empty'}-${width}.png`, fullPage: true, animations: 'disabled' });
    const metrics = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, header: !!document.querySelector('.mobile-app-header')?.getClientRects().length, nav: !!document.querySelector('.mobile-nav')?.getClientRects().length }));
    console.log(populated ? 'groups' : 'empty', metrics);
  }
  await context.close();
}
await browser.close();
if (phase === 'after') {
  for (const state of ['empty', 'groups']) for (const width of [769, 1280, 1440]) {
    const before = readFileSync(`test-results/mobile-redesign/before-${state}-${width}.png`);
    const after = readFileSync(`test-results/mobile-redesign/after-${state}-${width}.png`);
    assert(before.equals(after), `Desktop changed: ${state} at ${width}px`);
  }
  console.log('All six desktop screenshots match the committed baseline byte-for-byte.');
}
