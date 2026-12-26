import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedGroups } from '../app/seed.mjs';
import { balances } from '../app/engine.mjs';

const sizes = [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }];
const samples = () => seedGroups(JSON.parse(readFileSync('app/krabi.json', 'utf8')));

async function fixture(page, populated = true) {
  let groups = populated ? samples() : [];
  const calls = [];
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    calls.push(path);
    if (path === '/api/changes') {
      const group = request.postDataJSON().group;
      groups = [...groups.filter(g => g.id !== group.id), group];
    }
    if (path === '/api/auth/delete') groups = [];
    await route.fulfill({ json: path === '/api/auth/session' ? { authenticated: false } : { groups } });
  });
  await page.addInitScript(groups => {
    if (sessionStorage.getItem('regression-fixture')) return;
    sessionStorage.setItem('regression-fixture', '1');
    localStorage.setItem('tripsplit-guest', '1');
    localStorage.setItem('tripsplit-v1', JSON.stringify({ groups, activity: [], queue: [], profile: { name: 'VH', theme: 'dark', tourCompleted: true } }));
  }, groups);
  return { groups, calls };
}

async function geometry(page, modal = false) {
  await expect(page.locator(modal ? '[role=dialog]' : '#main')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (modal) await page.getByRole('dialog').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  const result = await page.evaluate(modal => {
    const root = modal ? document.querySelector('[role=dialog]') : document.querySelector('#main');
    const outside = [...root.querySelectorAll('button,a,input,select,textarea,h1,h2,h3')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && r.height && (r.left < -1 || r.right > innerWidth + 1);
    }).map(el => `${el.tagName}.${el.className}: ${el.textContent.slice(0, 60)}`);
    const fonts = [...root.querySelectorAll('input:not([type=checkbox]):not([type=radio]),select,textarea')].filter(el => el.getClientRects().length && parseFloat(getComputedStyle(el).fontSize) < 16).map(el => `${el.id || el.dataset.field}: ${getComputedStyle(el).fontSize}`);
    const clipped = [...root.querySelectorAll('.recent-expense-table,.group-grid,.group-card,.panel-body,.split-row,.stats,.setting-row,.new-layout')].filter(el => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1).map(el => `${el.className}: ${el.scrollWidth} > ${el.clientWidth}`);
    return { outside, fonts, clipped, scroll: document.documentElement.scrollWidth, width: innerWidth };
  }, modal);
  expect(result.outside, 'Controls and headings must fit the viewport').toEqual([]);
  expect(result.fonts, 'Mobile inputs must prevent automatic browser zoom').toEqual([]);
  expect(result.clipped, 'Cards and controls must not hide overflowing text or amounts').toEqual([]);
  expect(result.scroll).toBeLessThanOrEqual(result.width);
  if (modal) {
    expect(await page.locator('.scrim').evaluate(el => +getComputedStyle(el).zIndex)).toBeGreaterThan(50);
    const r = await page.getByRole('dialog').boundingBox();
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height).toBeLessThanOrEqual(page.viewportSize().height + 1);
    for (const button of await page.locator('.panel-foot button').all()) {
      const b = await button.boundingBox();
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, 'Modal footer actions must stay within the screen').toBeLessThanOrEqual(page.viewportSize().height);
    }
  }
}

async function close(page) {
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(page.locator('#overlay')).toBeEmpty();
}

test.describe('touch mobile regression', () => {
  test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  for (const size of sizes) {
    test.describe(`${size.width}x${size.height}`, () => {
      test.use({ viewport: size });

      test('account Sign out clears this device and opens sign-in', async ({ page }) => {
        const { calls } = await fixture(page);
        await page.goto('/settings');
        const button = page.getByRole('button', { name: 'Sign out', exact: true });
        await button.scrollIntoViewIfNeeded();
        await button.tap();
        await expect(page).toHaveURL(/\/signin$/);
        expect(calls).toContain('/api/auth/logout');
        expect(await page.evaluate(() => localStorage.getItem('tripsplit-v1'))).toBeNull();
        await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
      });

      test('account deletion confirmation is tappable and clears this device', async ({ page }) => {
        const { calls } = await fixture(page);
        await page.goto('/settings');
        await page.getByRole('button', { name: 'Delete account', exact: true }).tap();
        await expect(page.getByRole('dialog')).toBeVisible();
        await geometry(page, true);
        await page.getByRole('button', { name: 'Keep my account', exact: true }).tap();
        await expect(page.locator('#overlay')).toBeEmpty();
        await page.getByRole('button', { name: 'Delete account', exact: true }).tap();
        await page.getByRole('button', { name: 'Delete my account permanently', exact: true }).tap();
        await expect(page).toHaveURL(/\/signin$/);
        expect(calls).toContain('/api/auth/delete');
        expect(await page.evaluate(() => localStorage.getItem('tripsplit-v1'))).toBeNull();
      });

      test('settings selector fills its box and account actions have scroll clearance', async ({ page }, testInfo) => {
        await fixture(page);
        await page.goto('/settings');
        await geometry(page);
        await page.screenshot({ path: testInfo.outputPath('mobile-settings.png'), fullPage: true });
        const selector = page.locator('.setting-row .segmented');
        const box = await selector.boundingBox();
        const buttons = await selector.locator('button').all();
        let total = 0;
        for (const button of buttons) {
          const b = await button.boundingBox();
          total += b.width;
          expect(b.height).toBeGreaterThanOrEqual(44);
          await button.tap();
          await expect(button).toHaveClass(/active/);
        }
        expect(Math.abs(total - (box.width - 2)), 'Theme options must fill the entire selector').toBeLessThanOrEqual(2);
        await page.locator('[data-theme=dark][data-action]').tap();
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        const last = await page.getByRole('button', { name: 'Delete account', exact: true }).boundingBox();
        const nav = await page.locator('.mobile-nav').boundingBox();
        expect(last.y + last.height).toBeLessThan(nav.y - 16);
      });

      test('software keyboard Space, IME composition and Done finish the people list', async ({ page }, testInfo) => {
        await fixture(page, false);
        await page.goto('/groups/new');
        await page.locator('#group-name').fill('Mobile people');
        const people = page.locator('#group-people');
        await people.tap();
        await people.fill('Akash');
        // Android keyboards can report keyCode 229 instead of a Space keydown.
        await people.evaluate(el => {
          el.value += ' ';
          el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ' ' }));
        });
        await expect(people).toHaveValue('Akash, ');
        await people.evaluate(el => {
          el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
          el.value += 'Tara ';
          el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText', data: 'Tara ', isComposing: true }));
        });
        await expect(people).toHaveValue('Akash, Tara ');
        await people.dispatchEvent('compositionend', { data: 'Tara ' });
        await expect(people).toHaveValue('Akash, Tara, ');
        await people.press('Enter');
        await expect(people).toHaveValue('Akash, Tara');
        await expect(page).toHaveURL(/\/groups\/new$/);
        await expect(people).not.toBeFocused();
        await expect(people).toHaveAttribute('enterkeyhint', 'done');
        // A touch alternative also works on keyboards that dismiss without Enter.
        await people.tap();
        await page.getByRole('button', { name: 'Done adding people', exact: true }).tap();
        await expect(people).not.toBeFocused();
        await people.tap();
        await people.evaluate(el => el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertLineBreak', bubbles: true, cancelable: true })));
        await expect(people).not.toBeFocused();
        await expect(page).toHaveURL(/\/groups\/new$/);
        await people.tap();
        await page.locator('#new-group-form').dispatchEvent('submit', { bubbles: true, cancelable: true });
        await expect(people).not.toBeFocused();
        await expect(page).toHaveURL(/\/groups\/new$/);
        await page.screenshot({ path: testInfo.outputPath('mobile-people.png'), fullPage: true });
        await page.locator('#create-group').tap();
        await expect(page).toHaveURL(/\/g\//);
        const names = await page.evaluate(() => JSON.parse(localStorage.getItem('tripsplit-v1')).groups[0].members.map(m => m.name));
        expect(names).toEqual(['You', 'Akash', 'Tara']);
      });

      test('empty home, all tabs, search, sample and flat onboarding work by touch', async ({ page }) => {
        await fixture(page, false);
        await page.goto('/');
        await geometry(page);
        const header = await page.locator('.mobile-app-header').boundingBox();
        const greeting = await page.locator('.mobile-greeting').boundingBox();
        expect(greeting.y).toBeGreaterThanOrEqual(header.y + header.height + 8);
        for (const tab of await page.locator('.mobile-nav a').all()) {
          const b = await tab.boundingBox();
          expect(b.height).toBeGreaterThanOrEqual(44);
          expect(await tab.evaluate(el => getComputedStyle(el).fontSize)).toBe('11px');
        }
        const nav = page.locator('.mobile-nav');
        for (const [label, route] of [['Groups','/groups'],['Activity','/activity'],['More','/settings'],['Home','/']]) {
          await nav.getByRole('link', { name: label, exact: true }).tap();
          expect(new URL(page.url()).pathname).toBe(route);
          await expect(nav.locator('[aria-current]')).toHaveText(label);
          expect(await nav.locator('[aria-current]').evaluate(el => getComputedStyle(el).color)).toBe('rgb(243, 239, 230)');
          await geometry(page);
        }
        await expect(nav.locator('a')).toHaveText(['Home', 'Groups', 'Activity', 'More']);
        const widths = await nav.locator('a').evaluateAll(tabs => tabs.map(tab => tab.getBoundingClientRect().width));
        expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
        await page.locator('.mobile-onboarding-actions a').tap();
        await geometry(page);
        await page.locator('[data-calendar-for=starts-on]').tap();
        await expect(page.locator('.trip-calendar')).toBeVisible();
        const calendar = await page.locator('.trip-calendar').boundingBox();
        expect(calendar.x).toBeGreaterThanOrEqual(0);
        expect(calendar.x + calendar.width).toBeLessThanOrEqual(size.width);
        await page.locator('.trip-calendar [data-cal-value]').filter({ hasText: /^15$/ }).tap();
        await expect(page.locator('.trip-calendar')).toHaveCount(0);
        await nav.getByRole('link', { name: 'Home', exact: true }).tap();
        await page.locator('.mobile-flat-link').tap();
        await geometry(page);
        await expect(page).toHaveURL(/kind=home$/);
        await nav.getByRole('link', { name: 'Home', exact: true }).tap();
        await page.getByRole('link', { name: 'Search', exact: true }).tap();
        await geometry(page, true);
        await close(page);
        await page.locator('.mobile-onboarding button').tap();
        await expect(page.locator('.mobile-home .group-card')).toHaveCount(4);
        await geometry(page);
      });

      test('all populated screens and modal controls fit, scroll and close', async ({ page }) => {
        const { groups } = await fixture(page);
        const g = groups[0];
        const pages = ['/', '/groups', '/activity', '/settings', '/groups/new', `/g/${g.id}`, ...['balances','settle','people','payments'].map(tab => `/g/${g.id}/${tab}`)];
        for (const route of pages) {
          await test.step(route, async () => {
            await page.goto(route);
            await expect(page.locator('#main')).toBeVisible();
            await geometry(page);
          });
        }
        const payment = Object.entries(balances(g).net).find(([, n]) => n < 0);
        const modals = ['/search', '/add', `/g/${g.id}/e/${g.expenses[0].id}`, `/g/${g.id}/e/${g.expenses[0].id}/edit`, `/g/${g.id}/options`, `/g/${g.id}/share`, `/g/${g.id}/picture`, `/g/${g.id}/photo`, `/g/${g.id}/pay?from=${encodeURIComponent(payment[0])}&to=Asha&amount=${Math.abs(payment[1])}`];
        for (const route of modals) {
          await test.step(route, async () => {
            await page.goto(`/g/${g.id}`);
            await expect(page.locator('.group-hero')).toBeVisible();
            await page.evaluate(route => {
              const a = document.createElement('a'); a.href = route; a.textContent = 'Open test dialog'; document.querySelector('#main').append(a); a.click(); a.remove();
            }, route);
            await expect(page.getByRole('dialog')).toBeVisible();
            await geometry(page, true);
            await close(page);
            await expect(page).toHaveURL(new RegExp(`/g/${g.id}$`));
          });
        }
      });

      test('picture upload and currency preview keep their actions on screen', async ({ page }) => {
        const { groups } = await fixture(page);
        await page.goto(`/g/${groups[0].id}/options`);
        await page.getByRole('button', { name: 'Change', exact: true }).tap();
        await expect(page.getByRole('dialog')).toContainText('Change settling currency');
        await geometry(page, true);
        await page.getByRole('button', { name: 'Preview changes', exact: true }).tap();
        await geometry(page, true);
        await close(page);
        await page.goto('/groups/new');
        await page.locator('#group-name').fill('Mobile photo');
        await page.getByRole('button', { name: 'Change', exact: true }).tap();
        await geometry(page, true);
        await page.getByRole('button', { name: 'Use your own photo', exact: true }).tap();
        await geometry(page, true);
        const { default: sharp } = await import('sharp');
        const buffer = await sharp({ create: { width: 320, height: 240, channels: 3, background: '#123f33' } }).png().toBuffer();
        await page.locator('#photo-file').setInputFiles({ name: 'mobile.png', mimeType: 'image/png', buffer });
        await expect(page.getByRole('button', { name: 'Use photo', exact: true })).toBeEnabled();
        await geometry(page, true);
        await page.getByRole('button', { name: 'Use photo', exact: true }).tap();
        await expect(page.locator('#overlay')).toBeEmpty();
        await expect(page.locator('#group-name')).toHaveValue('Mobile photo');
      });

      test('expense draft, all split modes and save are accessible above navigation', async ({ page }, testInfo) => {
        const { groups } = await fixture(page);
        const g = groups[0];
        await page.goto(`/g/${g.id}`);
        await expect(page.locator('.group-hero')).toBeVisible();
        await page.evaluate(url => {
          const a = document.createElement('a'); a.href = url; document.querySelector('#main').append(a); a.click(); a.remove();
        }, `/g/${g.id}/add`);
        await page.locator('#expense-name').fill('Dinner');
        await page.locator('#expense-amount').fill('2400');
        await page.locator('#payer').selectOption('Asha');
        await page.screenshot({ path: testInfo.outputPath('mobile-expense.png') });
        for (const mode of ['Equally','Amounts','Percent','Shares']) {
          await page.getByRole('button', { name: mode, exact: true }).tap();
          await geometry(page, true);
          const save = await page.locator('[data-editor=save]').boundingBox();
          expect(save.y + save.height).toBeLessThanOrEqual(size.height);
        }
        await close(page);
        await expect(page).toHaveURL(new RegExp(`/g/${g.id}$`));
        await page.evaluate(url => {
          const a = document.createElement('a'); a.href = url; document.querySelector('#main').append(a); a.click(); a.remove();
        }, `/g/${g.id}/add`);
        await expect(page.locator('#expense-name')).toHaveValue('Dinner');
        await expect(page.locator('#expense-amount')).toHaveValue('2400');
        await page.locator('[data-editor=save]').tap();
        await expect(page.locator('#overlay')).toBeEmpty();
        await expect(page).toHaveURL(new RegExp(`/g/${g.id}$`));
      });
    });
  }
});
