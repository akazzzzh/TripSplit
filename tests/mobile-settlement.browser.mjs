import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';

test.use({ serviceWorkers: 'block' });

async function prepare(page) {
  let groups = seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8')));
  await page.route('**/api/**', route => {
    if (route.request().url().endsWith('/changes')) {
      const { group } = route.request().postDataJSON();
      groups = groups.map(g => g.id === group.id ? group : g);
    }
    return route.fulfill({ json: { groups } });
  });
  await page.addInitScript(groups => {
    if (sessionStorage.getItem('settlement-fixture')) return;
    sessionStorage.setItem('settlement-fixture', '1');
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, queue: [], activity: [], profile: { name: 'You', theme: 'dark', tourCompleted: true } }));
  }, groups);
}

for (const width of [360, 390, 412, 768]) {
  test(`mobile has one settlement plan and payments still work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await prepare(page);
    await page.goto('/g/krabi/settle');
    await expect(page.getByText('4 payments to settle the group', { exact: true })).toBeVisible();
    await expect(page.locator('[aria-label="Settlement view"]')).toBeHidden();
    const rows = page.locator('[aria-label="Payments to make"] .payment-row');
    const plan = await rows.allTextContents();
    expect(plan).toHaveLength(4);
    await page.goto('/g/krabi/settle?view=direct');
    await expect(page.getByText('4 payments to settle the group', { exact: true })).toBeVisible();
    await expect(rows).toHaveCount(4);
    expect(await rows.allTextContents()).toEqual(plan);
    await expect(page.getByRole('link', { name: 'Simplified', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Direct', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(page.getByText('4 payments to settle the group', { exact: true })).toBeVisible();
    await page.locator('[aria-label="Payments to make"]').getByRole('link', { name: 'Pay', exact: true }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page).toHaveURL(/settle\?view=direct$/);
    await expect(rows).toHaveCount(4);
    await page.locator('[aria-label="Payments to make"]').getByRole('link', { name: 'Pay', exact: true }).first().click();
    await page.getByRole('button', { name: 'Mark as paid', exact: true }).click();
    await expect(page.locator('#overlay')).toBeEmpty();
    await expect(page.getByText('3 payments to settle the group', { exact: true })).toBeVisible();
  });
}

for (const width of [769, 1280, 1440]) {
  test(`approved desktop settlement choices remain functional at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await prepare(page);
    await page.goto('/g/krabi/settle');
    await expect(page.getByRole('link', { name: 'Simplified', exact: true })).toBeVisible();
    await expect(page.getByText('4 payments to settle the group', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Direct', exact: true }).click();
    await expect(page.getByText('15 individual debts', { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText('4 payments to settle the group', { exact: true })).toBeVisible();
    await expect(page.locator('[aria-label="Settlement view"]')).toBeHidden();
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByText('15 individual debts', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Simplified', exact: true })).toBeVisible();
  });
}
