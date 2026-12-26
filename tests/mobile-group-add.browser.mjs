import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });
for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 768, height: 1024 }]) {
  test(`existing groups can add multiple named expenses from the header at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    let groups = seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8')));
    const originalIds = groups[0].expenses.map(e => e.id);
    await page.route('**/api/**', route => {
      if (route.request().url().endsWith('/changes')) {
        const { group } = route.request().postDataJSON();
        groups = groups.map(g => g.id === group.id ? group : g);
      }
      return route.fulfill({ json: { groups } });
    });
    await page.addInitScript(groups => {
      if (sessionStorage.getItem('group-add-fixture')) return;
      sessionStorage.setItem('group-add-fixture', '1');
      localStorage.setItem('tripsplit-guest', '1');
      localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, queue: [], activity: [], profile: { name: 'You', theme: 'dark', tourCompleted: true } }));
    }, groups);
    await page.goto('/g/krabi');
    const add = page.locator('.group-hero .hero-actions').getByRole('link', { name: 'Add expense', exact: true });
    for (const tab of ['Expenses', 'Balances', 'Settle up', 'People']) {
      await page.getByRole('navigation', { name: 'Group navigation' }).getByRole('link', { name: tab, exact: true }).tap();
      await expect(add).toBeVisible();
      expect(await add.getAttribute('href')).toBe('/g/krabi/add');
      const button = await add.boundingBox(), subtitle = await page.locator('.group-hero .hero-top p').boundingBox();
      expect(button.height).toBeGreaterThanOrEqual(44);
      expect(button.x).toBeGreaterThanOrEqual(subtitle.x + subtitle.width + 8);
      expect(button.x + button.width).toBeLessThanOrEqual(viewport.width - 16);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.getByRole('navigation', { name: 'Group navigation' }).getByRole('link', { name: 'Expenses', exact: true }).tap();
    if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('group-add-header.png') });
    await expect(page.locator('.mobile-nav a')).toHaveText(['Home', 'Groups', 'Activity', 'More']);
    for (const [index, title, amount] of [[1, 'Airport taxi 101', '450'], [2, 'Coffee', '100']]) {
      await add.tap();
      await expect(page).toHaveURL(/\/g\/krabi\/add$/);
      await page.getByRole('textbox', { name: 'Expense name', exact: true }).fill(title);
      await page.getByRole('textbox', { name: 'Amount', exact: true }).fill(amount);
      await page.locator('#currency').selectOption('INR');
      await page.locator('[data-editor=save]').tap();
      await expect(page).toHaveURL(/\/g\/krabi$/);
      await expect(page.locator('#overlay')).toBeEmpty();
      await expect(add).toBeVisible();
      const expenses = await page.evaluate(() => JSON.parse(localStorage.getItem('tripsplit-v1')).groups.find(g => g.id === 'krabi').expenses);
      expect(expenses).toHaveLength(originalIds.length + index);
      expect(expenses.slice(0, originalIds.length).map(e => e.id)).toEqual(originalIds);
      expect(expenses.at(-1).title).toBe(title);
      expect(expenses.at(-1).amount).toBe(Number(amount) * 100);
      expect(new Set(expenses.map(e => e.id)).size).toBe(expenses.length);
    }
    await page.reload();
    await expect(add).toBeVisible();
    await expect(page.locator('.mobile-expenses')).toContainText('Airport taxi 101');
    await expect(page.locator('.mobile-expenses')).toContainText('Coffee');
  });
}
