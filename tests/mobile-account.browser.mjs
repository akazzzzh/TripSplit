import { test, expect } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 412, height: 915 }]) {
  test.describe(`live mobile account ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    for (const deleting of [false, true]) {
      test(`${deleting ? 'delete account permanently' : 'sign out'} works against the local API`, async ({ page }) => {
        // Every browser context gets its own disposable local guest session.
        await page.goto('/signin');
        await page.getByRole('button', { name: 'Try without an account' }).tap();
        await page.locator('#onboarding-name').fill('Mobile regression guest');
        await page.locator('#onboarding-name-form button').tap();
        await page.getByRole('button', { name: 'Skip tour', exact: true }).tap();
        await page.locator('.mobile-nav').getByRole('link', { name: 'More', exact: true }).tap();
        const response = page.waitForResponse(r => r.url().endsWith(deleting ? '/api/auth/delete' : '/api/auth/logout') && r.request().method() === 'POST');
        if (deleting) {
          await page.getByRole('button', { name: 'Delete account', exact: true }).tap();
          await page.getByRole('button', { name: 'Delete my account permanently', exact: true }).tap();
        } else await page.getByRole('button', { name: 'Sign out', exact: true }).tap();
        expect((await response).ok()).toBe(true);
        await expect(page).toHaveURL(/\/signin$/);
        const state = await page.evaluate(async () => {
          const request = indexedDB.open('tripsplit', 1);
          return new Promise((resolve, reject) => {
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
              const db = request.result;
              const snapshotGone = !db.objectStoreNames.contains('state');
              db.close();
              resolve({ snapshotGone, localGone: !localStorage.getItem('tripsplit-v1'), guestGone: !localStorage.getItem('tripsplit-guest') });
            };
          });
        });
        expect(state).toEqual({ snapshotGone: true, localGone: true, guestGone: true });
        await page.reload();
        await expect(page).toHaveURL(/\/signin$/);
        await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
      });
    }
  });
}
