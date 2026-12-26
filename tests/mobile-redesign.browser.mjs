import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';

test.use({ serviceWorkers: 'block' });

async function prepare(page, populated) {
  const groups = populated ? seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8'))) : [];
  await page.route('**/api/**', route => {
    if (route.request().url().endsWith('/changes')) {
      const { group } = route.request().postDataJSON();
      const i = groups.findIndex(g => g.id === group.id);
      if (i < 0) groups.push(group); else groups[i] = group;
    }
    return route.fulfill({ json: { groups } });
  });
  await page.addInitScript(data => {
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify(data));
  }, { groups, queue: [], activity: [], profile: { name: 'VH', theme: 'dark', tourCompleted: true } });
  return groups;
}

async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('.mobile-nav a')).toHaveCount(5);
  expect(await page.locator('.mobile-nav').evaluate(el => Math.round(el.getBoundingClientRect().height))).toBe(64);
}

for (const width of [390, 412, 768]) {
  test(`mobile onboarding and navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await prepare(page, false);
    await page.goto('/');
    await expect(page.locator('.mobile-app-header')).toBeVisible();
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('.mobile-onboarding h1')).toHaveText('Create your first group');
    const card = await page.locator('.mobile-onboarding').boundingBox();
    for (const action of await page.locator('.mobile-onboarding a, .mobile-onboarding button').all()) {
      const box = await action.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(card.x);
      expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
      expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height);
    }
    await noOverflow(page);
    await page.locator('.mobile-onboarding-actions a').click();
    await expect(page).toHaveURL(/\/groups\/new$/);
    await page.locator('.mobile-nav').getByRole('link', { name: 'Home', exact: true }).click();
    await page.locator('.mobile-flat-link').click();
    await expect(page).toHaveURL(/kind=home/);
    await page.locator('.mobile-nav').getByRole('link', { name: 'Home', exact: true }).click();
    for (const [label, url] of [['Groups', '/groups'], ['Activity', '/activity'], ['More', '/settings'], ['Home', '/']]) {
      await page.locator('.mobile-nav').getByRole('link', { name: label, exact: true }).click();
      expect(new URL(page.url()).pathname).toBe(url);
      await expect(page.locator('.mobile-nav [aria-current="page"]')).toHaveText(label);
      await noOverflow(page);
    }
    await page.locator('.mobile-nav').getByRole('link', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Add an expense');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.locator('.mobile-utilities a[aria-label="Search"]').click();
    await expect(page.getByRole('dialog')).toContainText('Search');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.locator('.mobile-utilities a[aria-label="Notifications and activity"]').click();
    await expect(page).toHaveURL(/\/activity$/);
    await page.locator('.mobile-nav').getByRole('link', { name: 'Home', exact: true }).click();
    await page.locator('.mobile-onboarding button').click();
    await expect(page.locator('.mobile-home .group-card').first()).toBeVisible();
  });

  test(`mobile group filters and contextual Add at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const groups = await prepare(page, true);
    await page.goto('/');
    await expect(page.locator('.mobile-home .group-card')).toHaveCount(groups.length);
    for (const [label, expected] of [
      ['Trips', groups.filter(g => g.kind === 'trip').length],
      ['Flats', groups.filter(g => g.kind === 'home').length],
      ['Settled', 1],
      ['All', groups.length],
    ]) {
      await page.locator('.mobile-view-switcher').getByRole('link', { name: label, exact: true }).click();
      await expect(page.locator('.mobile-view-switcher [aria-current]')).toHaveText(label);
      await expect(page.locator('.mobile-home .group-card')).toHaveCount(expected);
      await noOverflow(page);
    }
    await page.locator('.mobile-home .group-card').first().click();
    await expect(page.locator('.mobile-nav [aria-current]')).toHaveText('Groups');
    await noOverflow(page);
    await page.locator('.mobile-nav').getByRole('link', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(/\/g\/[^/]+\/add$/);
  });
}

for (const width of [769, 1280, 1440]) {
  test(`mobile surfaces stay hidden on desktop at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepare(page, true);
    for (const route of ['/', '/groups', '/activity', '/settings']) {
      await page.goto(route);
      await expect(page.locator('.mobile-app-header')).toBeHidden();
      await expect(page.locator('.mobile-home')).toBeHidden();
      await expect(page.locator('.mobile-nav')).toBeHidden();
      await expect(page.locator('.sidebar')).toBeVisible();
    }
  });
}
