import { test, expect } from '@playwright/test';
test('Supported GIS initializes and renders before click, then posts its ID token without redirects', async ({page}) => {
  await page.addInitScript(() => {
    window.IdentityCredential = class {};
    Object.defineProperty(navigator, 'credentials', {value: {get() {throw Error('Direct FedCM must not be called');}}});
    window.google={accounts:{id:{initialize(config){window.googleConfig=config;},renderButton(host,options){window.googleOptions=options;const button=document.createElement('button');button.textContent='Continue with Google';button.style.width=options.width+'px';button.onclick=()=>window.googleConfig.callback({credential:'test-credential'});host.append(button);}}}};
  });
  let posted;
  await page.route('**/api/auth/google', async route => {expect(route.request().method()).toBe('POST');posted=route.request().postDataJSON();await route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Test credential rejected'})});});
  await page.goto('/signin');
  const frame=page.locator('.google-signin-frame');
  await expect(frame).toHaveAttribute('data-ready','true');
  expect(await page.evaluate(()=>window.googleConfig.client_id)).toBeTruthy();
  expect(await page.evaluate(()=>window.googleOptions.text)).toBe('continue_with');
  await expect(frame.locator('a')).toBeVisible();
  await expect(frame.locator('a')).toHaveText('Continue with Google');
  await expect(frame.locator('.google-gis-button')).toHaveCSS('opacity','0');
  const before=await frame.boundingBox();
  await page.getByRole('button',{name:'Continue with Google',exact:true}).click();
  await expect.poll(()=>posted?.credential).toBe('test-credential');
  await expect(page).toHaveURL(/\/signin$/);
  expect(await frame.boundingBox()).toEqual(before);
  await page.setViewportSize({width:390,height:844});
  expect(await frame.evaluate(el=>el.getBoundingClientRect().right<=innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/google-button-stable.png'});
});
