import {test, expect} from '@playwright/test';

test('Sign-in retries failed config instead of retaining a false not-configured state', async ({page}) => {
  await page.addInitScript(() => {
    window.google={accounts:{id:{
      initialize(config){window.googleConfig=config;},
      renderButton(host){const button=document.createElement('button');button.textContent='Continue with Google';host.append(button);},
    }}};
  });
  let calls=0;
  await page.route('**/api/auth/config', route => {
    calls++;
    return route.fulfill({status:calls===1?503:200,contentType:'application/json',body:JSON.stringify(calls===1
      ? {error:'Cloud database authentication failed.'}
      : {googleEnabled:true,googleClientId:'recovered-client-id'})});
  });
  await page.goto('/signin');
  const frame=page.locator('.google-signin-frame');
  await expect(frame).toHaveAttribute('data-error','Cloud database authentication failed.');
  await page.getByRole('link',{name:'Continue with Google',exact:true}).click();
  await expect(frame).toHaveAttribute('data-ready','true');
  expect(calls).toBe(2);
  expect(await page.evaluate(()=>window.googleConfig.client_id)).toBe('recovered-client-id');
  await expect(frame).not.toHaveAttribute('data-error',/.+/);
});
