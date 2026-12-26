import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';
import { decimal, format } from '../app/money.mjs';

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
    if (sessionStorage.getItem('consumer-fixture')) return;
    sessionStorage.setItem('consumer-fixture', '1');
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, queue: [], activity: [], profile: { name: 'You', theme: 'dark', tourCompleted: true } }));
  }, groups);
  return groups;
}
const savedGroup = page => page.evaluate(() => JSON.parse(localStorage.getItem('tripsplit-v1')).groups.find(g => g.id === 'krabi'));
async function fit(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const root = page.locator('[role=dialog]').last();
  if (await root.count()) {
    expect(await root.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const button of await root.locator('.panel-foot button').all()) {
      const r = await button.boundingBox();
      expect(r.x + r.width).toBeLessThanOrEqual(page.viewportSize().width);
      expect(r.y + r.height).toBeLessThanOrEqual(page.viewportSize().height);
    }
  }
}

test.describe('mobile consumer improvements', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 768, height: 1024 }]) {
    test.describe(`${viewport.width}px`, () => {
      test.use({ viewport });
      test('group delete is a matching action with explicit confirmation and cancel', async ({ page }, testInfo) => {
        await prepare(page);
        await page.goto('/g/krabi/options');
        const trigger = page.getByRole('button', { name: 'Delete group', exact: true });
        await expect(trigger).toBeVisible();
        await expect(page.locator('.mobile-delete-confirm')).toBeHidden();
        const action = await page.getByRole('button', { name: 'Download CSV', exact: true }).boundingBox();
        const deletion = await trigger.boundingBox();
        expect(deletion.width).toBeCloseTo(action.width, 2);
        expect(deletion.height).toBeCloseTo(action.height, 2);
        await page.locator('#option-name').fill('Unsaved group name');
        await trigger.tap();
        await expect(page.locator('.mobile-delete-confirm')).toContainText('All 11 expenses will be deleted for everyone in Krabi. Archive instead to keep the record.');
        await page.locator('.mobile-delete-confirm').getByRole('button', { name: 'Cancel', exact: true }).tap();
        await expect(trigger).toBeVisible();
        await expect(page.locator('#option-name')).toHaveValue('Unsaved group name');
        await trigger.tap();
        await fit(page);
        if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('group-delete.png') });
        await page.locator('.mobile-delete-confirm').getByRole('button', { name: 'Delete for everyone', exact: true }).tap();
        await expect(page).toHaveURL(/\/$/);
        expect((await savedGroup(page)).deleted).toBe(true);
      });

      test('name and amount stay separate, drafts survive, and save has no success toast', async ({ page }, testInfo) => {
        await prepare(page);
        await page.goto('/g/krabi/add');
        const name = page.getByRole('textbox', { name: 'Expense name', exact: true });
        const amount = page.getByRole('textbox', { name: 'Amount', exact: true });
        await name.fill('Room 101, paid by You');
        await expect(amount).toHaveValue('');
        await expect(page.locator('[data-editor=save]')).toBeDisabled();
        await page.locator('#currency').selectOption('INR');
        await amount.fill('1500.50');
        await name.fill('Room 101');
        await expect(amount).toHaveValue('1500.50');
        await page.locator('summary').tap();
        await expect(page.locator('[data-manual=category]')).toHaveCount(0);
        await expect(page.locator('summary')).not.toContainText('category');
        await page.getByRole('button', { name: 'Close', exact: true }).tap();
        await page.goto('/g/krabi/add');
        await expect(name).toHaveValue('Room 101');
        await expect(amount).toHaveValue('1500.50');
        await fit(page);
        if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('expense-fields.png') });
        await page.locator('[data-editor=save]').tap();
        await expect(page.locator('#overlay')).toBeEmpty();
        const expense = (await savedGroup(page)).expenses.at(-1);
        expect(expense.title).toBe('Room 101');
        expect(expense.amount).toBe(150050);
        expect(Object.values(expense.shares).reduce((a,b) => a+b, 0)).toBe(expense.settled);
        await expect(page.locator('#toast')).toBeEmpty();
        await page.goto(`/g/krabi/e/${expense.id}/edit`);
        await expect(name).toHaveValue('Room 101');
        await expect(amount).toHaveValue('1500.50');
      });

      test('editing existing expenses keeps their original amount, name and category', async ({ page }) => {
        const groups = await prepare(page), expense = groups[0].expenses[0];
        await page.goto(`/g/krabi/e/${expense.id}/edit`);
        await expect(page.locator('#expense-name')).toHaveValue(expense.title);
        await expect(page.locator('#expense-amount')).toHaveValue(decimal(expense.amount, expense.currency));
        await page.locator('#expense-name').fill('Flight 2026');
        await page.locator('[data-editor=save]').tap();
        await expect(page.locator('#overlay')).toBeEmpty();
        const result = (await savedGroup(page)).expenses.find(e => e.id === expense.id);
        expect(result.title).toBe('Flight 2026');
        expect(result.amount).toBe(expense.amount);
        expect(result.category).toBe(expense.category);
      });

      test('filter pill stays mounted and responds to taps, swipes and history', async ({ page }, testInfo) => {
        await prepare(page);
        await page.goto('/');
        const nav = page.locator('.mobile-view-switcher');
        await expect(nav).toBeVisible();
        const indicator = await page.locator('.mobile-tab-indicator').elementHandle();
        const allCount = await page.locator('.mobile-home .group-card').count();
        await nav.getByRole('link', { name: 'Trips', exact: true }).tap();
        await expect(nav).toHaveAttribute('data-index', '1');
        expect(await indicator.evaluate(el => el.isConnected)).toBe(true);
        await expect(page.locator('.mobile-group-results')).toHaveAttribute('data-direction', 'left');
        await expect(page.locator('.mobile-home .group-card')).toHaveCount(2);
        await indicator.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
        const pill = await indicator.boundingBox(), active = await nav.locator('a.active').boundingBox();
        expect(Math.abs(pill.x - active.x)).toBeLessThan(1);
        expect(Math.abs(pill.width - active.width)).toBeLessThan(1);
        if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('home-filter.png') });
        await page.locator('.mobile-group-results').evaluate(el => {
          el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, isPrimary: true, pointerType: 'touch', clientX: 280, clientY: 450 }));
          el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, isPrimary: true, pointerType: 'touch', clientX: 90, clientY: 455 }));
          document.querySelector('.mobile-home .group-card')?.click();
        });
        await expect(nav).toHaveAttribute('data-index', '2');
        await expect(page.locator('.mobile-home .group-card')).toHaveCount(1);
        await expect(page).toHaveURL(/view=flats$/);
        await page.locator('.mobile-group-results').evaluate(el => {
          el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, isPrimary: true, pointerType: 'touch', clientX: 90, clientY: 450 }));
          el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, isPrimary: true, pointerType: 'touch', clientX: 92, clientY: 600 }));
        });
        await expect(nav).toHaveAttribute('data-index', '2');
        await nav.getByRole('link', { name: 'All', exact: true }).tap();
        await expect(page.locator('.mobile-group-results')).toHaveAttribute('data-direction', 'right');
        await expect(page.locator('.mobile-home .group-card')).toHaveCount(allCount);
        await page.goBack();
        await expect(nav).toHaveAttribute('data-index', '2');
        await fit(page);
      });

      test('three-dot menu replaces header buttons and preserves creation and deletion mode', async ({ page }, testInfo) => {
        await prepare(page);
        await page.goto('/groups');
        await expect(page.locator('.desktop-group-actions')).toBeHidden();
        const trigger = page.getByRole('button', { name: 'Group actions', exact: true });
        const menu = page.locator('#groups-options');
        await trigger.tap();
        await expect(menu).toBeVisible();
        if (viewport.width === 390) await page.screenshot({ path: testInfo.outputPath('groups-menu.png') });
        await page.getByRole('heading', { name: 'All groups', exact: true }).tap();
        await expect(menu).toBeHidden();
        await trigger.tap(); await trigger.tap();
        await expect(menu).toBeHidden();
        await trigger.tap();
        await menu.getByRole('menuitem', { name: 'New group', exact: true }).tap();
        await expect(page).toHaveURL(/\/groups\/new$/);
        await page.goto('/groups');
        await trigger.tap();
        await menu.getByRole('menuitem', { name: 'Delete group', exact: true }).tap();
        await expect(page.getByRole('button', { name: 'Select all', exact: true })).toBeVisible();
        await expect(page.locator('[data-select-group]')).toHaveCount(4);
        await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
        await expect(trigger).toBeVisible();
        await trigger.tap();
        await menu.getByRole('menuitem', { name: 'Delete group', exact: true }).tap();
        await page.locator('[data-select-group="krabi"]').tap();
        await page.locator('[data-action=groups-confirm]').tap();
        await page.locator('[data-action=groups-delete]').tap();
        await expect(page.locator('.all-groups-page .group-card')).toHaveCount(3);
        await fit(page);
      });

      test('Activity shows each balance effect once and data controls align', async ({ page }) => {
        const groups = await prepare(page), g = groups[0], e = g.expenses[0];
        await page.goto('/activity');
        await expect(page.locator('.recent-expense-table')).toBeHidden();
        const row = page.locator(`.mobile-activity-expense[href="/g/krabi/e/${e.id}"]`);
        await expect(row).toBeVisible();
        await expect(row.locator('.mobile-activity-amount > strong')).toHaveText(format(e.settled, g.currency));
        expect(await row.locator('.mobile-activity-title small').textContent()).not.toMatch(/owe|lent/);
        expect(await row.locator('.mobile-activity-amount > small').count()).toBe(1);
        await fit(page);
        await page.goto('/settings');
        const heading = page.getByRole('heading', { name: 'Your data', exact: true });
        const typography = el => {
          const s = getComputedStyle(el);
          return [s.fontFamily, s.fontSize, s.fontWeight, s.fontStyle, s.lineHeight, s.letterSpacing];
        };
        expect(await heading.evaluate(typography)).toEqual(await page.getByRole('heading', { name: 'App', exact: true }).evaluate(typography));
        expect((await heading.boundingBox()).x).toBe((await page.locator('.settings-section').last().boundingBox()).x);
      });
    });
  }
});

for (const width of [390, 1440]) {
  test(`installation is offered again after uninstall when the browser renews eligibility at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepare(page);
    await page.goto('/settings');
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Unsaved install test');
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = async () => {};
      event.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(event);
    });
    await page.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(page.locator('#install-setting')).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Your name', exact: true })).toHaveValue('Unsaved install test');
    expect(await page.evaluate(() => localStorage.getItem('tripsplit-installed'))).toBe('1');
    await page.reload();
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('#install-setting')).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Unsaved reinstall test');
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      window.reinstallPrompts = 0;
      event.prompt = async () => { window.reinstallPrompts++; };
      event.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(event);
    });
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('tripsplit-installed'))).toBeNull();
    await expect(page.getByRole('textbox', { name: 'Your name', exact: true })).toHaveValue('Unsaved reinstall test');
    await page.getByRole('button', { name: 'Install', exact: true }).click();
    expect(await page.evaluate(() => window.reinstallPrompts)).toBe(1);
    await expect(page.locator('#install-setting')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tripsplit-installed'))).toBe('1');
  });
  test(`standalone launch never displays installation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepare(page);
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto('/settings');
    await expect(page.locator('#main')).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toHaveCount(0);
  });
  test(`installation from the browser hides the existing offer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepare(page);
    await page.goto('/settings');
    await expect(page.locator('#main')).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect(page.locator('#install-setting')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tripsplit-installed'))).toBe('1');
    // An uninstall and renewed offer can also happen without reloading this tab.
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = async () => {};
      event.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(event);
    });
    await expect(page.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Install', exact: true }).click();
    await expect(page.locator('#install-setting')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('tripsplit-installed'))).toBeNull();
  });
}
