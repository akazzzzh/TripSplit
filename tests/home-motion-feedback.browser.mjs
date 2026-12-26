import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';

test.use({ serviceWorkers: 'block' });
async function prepare(page, seeded = true) {
  let groups = seeded ? seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8'))) : [];
  let bootstraps = 0;
  await page.route('**/api/**', route => {
    if (route.request().url().endsWith('/changes')) {
      const { group } = route.request().postDataJSON();
      groups = [...groups.filter(g => g.id !== group.id), group];
    }
    if (route.request().url().endsWith('/bootstrap')) bootstraps++;
    return route.fulfill({ json: { groups } });
  });
  await page.addInitScript(groups => {
    if (!sessionStorage.getItem('motion-fixture')) {
      sessionStorage.setItem('motion-fixture', '1');
      localStorage.setItem('tripsplit-guest', '1');
      localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, queue: [], activity: [], profile: { name: 'You', theme: 'dark', tourCompleted: true } }));
    }
    window.creationNotifications = [];
    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes)
          if (/expense added|group created/i.test(node.textContent)) window.creationNotifications.push(node.textContent);
      }).observe(document.querySelector('#toast'), { childList: true, subtree: true });
    });
  }, groups);
  const count = () => bootstraps;
  count.setGroups = next => { groups = next; };
  return count;
}

async function settled(page, index) {
  const nav = page.locator('.mobile-view-switcher');
  await expect(nav).toHaveAttribute('data-index', String(index));
  await expect(page.locator('[data-outgoing]')).toHaveCount(0);
  await page.locator('.mobile-tab-indicator').evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const pill = await page.locator('.mobile-tab-indicator').boundingBox(), tab = await nav.locator('a.active').boundingBox();
  expect(Math.abs(pill.x - tab.x)).toBeLessThan(1);
  expect(Math.abs(pill.width - tab.width)).toBeLessThan(1);
  expect(await page.locator('.mobile-group-results').evaluate(el => el.style.height)).toBe('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function touchSwipe(page, session, direction, vertical = false) {
  const card = await page.locator('.mobile-group-content:not([data-outgoing]) .group-card').first().boundingBox();
  const x = vertical ? Math.round(card.x + card.width / 2) : direction < 0 ? page.viewportSize().width - 70 : 70;
  const y = Math.round(Math.min(page.viewportSize().height - 160, card.y + 70));
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 5; step++) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (vertical ? 0 : direction * step * 30), y: y - (vertical ? step * 26 : 0) }] });
    await page.waitForTimeout(20);
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('mobile Home motion', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 768, height: 1024 }]) {
    test(`pill, two-way transitions and native swipes work at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await prepare(page);
      await page.goto('/');
      await expect(page.locator('.mobile-balance-card')).toBeVisible();
      const summary = await page.locator('.mobile-balance-card').elementHandle(), pill = await page.locator('.mobile-tab-indicator').elementHandle();
      const originalData = await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('tripsplit-v1')).groups));
      const session = await page.context().newCDPSession(page);
      await touchSwipe(page, session, -1);
      await settled(page, 1);
      await expect(page.locator('.mobile-home .group-card')).toHaveCount(2);
      expect(await summary.evaluate(el => el.isConnected)).toBe(true);
      expect(await pill.evaluate(el => el.isConnected)).toBe(true);
      expect(await page.locator('.mobile-tab-indicator').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0.28s');
      const nav = page.locator('.mobile-view-switcher');
      // Dispatch in one browser turn to inspect both animated layers before completion.
      const animation = await nav.getByRole('link', { name: 'Flats', exact: true }).evaluate(el => {
        el.click();
        const outgoing = document.querySelector('[data-outgoing]');
        const current = document.querySelector('.mobile-group-content:not([data-outgoing])');
        return { inert: outgoing?.inert, ariaHidden: outgoing?.getAttribute('aria-hidden'), frames: current.getAnimations()[0]?.effect.getKeyframes(), timing: current.getAnimations()[0]?.effect.getTiming() };
      });
      expect(animation.inert).toBe(true);
      expect(animation.ariaHidden).toBe('true');
      expect(animation.frames[0].opacity).toBe('0');
      expect(animation.frames[0].transform).toBe('translateX(24px)');
      expect(animation.timing.duration).toBe(280);
      expect(animation.timing.easing).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
      await settled(page, 2);
      await nav.evaluate(el => {
        for (const index of [0, 3, 1, 2, 3]) el.querySelectorAll('a')[index].click();
      });
      await settled(page, 3);
      await expect(page.locator('.mobile-home .group-card')).toHaveCount(1);
      await touchSwipe(page, session, -1);
      await settled(page, 3);
      await touchSwipe(page, session, 1);
      await settled(page, 2);
      await nav.getByRole('link', { name: 'All', exact: true }).tap();
      await settled(page, 0);
      await touchSwipe(page, session, 0, true);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      await expect(nav).toHaveAttribute('data-index', '0');
      expect(await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('tripsplit-v1')).groups))).toBe(originalData);
    });
  }

  test('background sync preserves the selected tab, pill, summary and unchanged cards', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.install();
    const count = await prepare(page);
    await page.goto('/');
    await page.locator('.mobile-view-switcher').getByRole('link', { name: 'Flats', exact: true }).tap();
    await settled(page, 2);
    const nodes = await page.locator('.mobile-tab-indicator,.mobile-balance-card,.mobile-group-content:not([data-outgoing]) .group-card').elementHandles();
    const before = count();
    await page.clock.fastForward(16000);
    await expect.poll(count).toBeGreaterThan(before);
    await expect.poll(async () => Promise.all(nodes.map(node => node.evaluate(el => el.isConnected)))).toEqual(nodes.map(() => true));
    await settled(page, 2);
  });

  test('reduced motion changes filters without sliding or animated layers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await prepare(page);
    await page.goto('/');
    await page.locator('.mobile-view-switcher').getByRole('link', { name: 'Trips', exact: true }).tap();
    await settled(page, 1);
    expect(await page.locator('.mobile-group-results').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    expect(await page.locator('.mobile-tab-indicator').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
  });

  test('synced group updates remain current when resizing from mobile to desktop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.install();
    const count = await prepare(page);
    await page.goto('/');
    await page.locator('.mobile-view-switcher').getByRole('link', { name: 'Flats', exact: true }).tap();
    await settled(page, 2);
    const groups = seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8')));
    groups.find(g => g.kind === 'home').name = 'Updated flat';
    count.setGroups(groups);
    await page.clock.fastForward(16000);
    await expect(page.locator('.mobile-home .group-card h3')).toHaveText('Updated flat');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expect(page.locator('.home-columns').getByRole('heading', { name: 'Updated flat', exact: true })).toBeVisible();
    await expect(page.locator('.mobile-home')).toBeHidden();
  });
});

for (const width of [360, 390, 412, 1440]) {
  test(`creation success never shows expense-added or group-created feedback at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 915 });
    await prepare(page, false);
    await page.goto('/groups/new');
    await page.locator('#group-name').fill('Silent group');
    await page.locator('#group-people').fill('Asha, Tara');
    await page.locator('#create-group').click();
    await expect(page).toHaveURL(/\/g\/[^/]+$/);
    await expect(page.locator('#toast')).toBeEmpty();
    await (width <= 768
      ? page.locator('#expense-results').getByRole('link', { name: 'Add an expense', exact: true })
      : page.locator('.group-hero .hero-actions').getByRole('link', { name: 'Add expense', exact: true })).click();
    if (width <= 768) {
      await page.locator('#expense-name').fill('Lunch 2026');
      await page.locator('#expense-amount').fill('-1');
      await page.locator('#expense-amount').press('Enter');
      await expect(page.locator('#toast')).toContainText('positive amount');
      await page.locator('#expense-amount').fill('29.50');
    } else {
      await page.locator('[data-field=text]').fill('Lunch');
      await page.locator('[data-field=text]').press('Enter');
      await expect(page.locator('#toast')).toContainText('amount');
      await page.locator('[data-field=text]').fill('Lunch 29.50');
    }
    await page.locator('[data-editor=save]').click();
    await expect(page.locator('#overlay')).toBeEmpty();
    await expect(page.locator('#toast')).toBeEmpty();
    expect(await page.evaluate(() => window.creationNotifications)).toEqual([]);
    const groups = await page.evaluate(() => JSON.parse(localStorage.getItem('tripsplit-v1')).groups);
    expect(groups).toHaveLength(1);
    expect(groups[0].expenses).toHaveLength(1);
    expect(groups[0].expenses[0].amount).toBe(2950);
  });
}
