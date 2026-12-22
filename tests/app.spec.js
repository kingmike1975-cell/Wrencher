// The iPhone app build (app/www, made by tools/make-app.mjs) and the profile deletion the App Store asks for.
import { test, expect } from '@playwright/test';

test('app build starts with everything from the phone: no outside requests, fonts bundled', async ({ page }) => {
  const errors = [], outside = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (!r.url().startsWith('http://localhost:8789/')) outside.push(r.url()); });
  await page.goto('http://localhost:8789/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  const fonts = await page.evaluate(async () => [(await document.fonts.load('12px "Press Start 2P"', 'A')).length, (await document.fonts.load('12px VT323', 'A')).length]);
  expect(fonts).toEqual([1, 1]);
  expect(await page.evaluate(() => [window.WRENCHER_APP, typeof window.WRENCHER_API])).toEqual([true, 'string']);
  expect(await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.controller)).toBeFalsy();
  await page.waitForTimeout(500);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('signed-in player can delete their profile from the game', async ({ page }) => {
  const errors = [], deletes = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/api/ping', r => r.fulfill({ json: { ok: true, cloud: true } }));
  await page.route('**/api/save', r => r.fulfill({ json: { name: 'Tester', save: null } }));
  await page.route('**/api/account', r => { deletes.push([r.request().method(), r.request().headers().authorization]); return r.fulfill({ json: { ok: true, deleted: 'Tester' } }); });
  await page.addInitScript(() => { localStorage.setItem('wrencher.tok', 'a'.repeat(64)); localStorage.setItem('wrencher.name', 'Tester'); });
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  await expect(page.locator('#cbwho')).toHaveText('TESTER: SWITCH');
  await page.locator('#cbwho').click();
  await expect(page.locator('#cloud h1')).toHaveText('TESTER');
  await page.locator('#adel').click();
  await expect(page.locator('#aerr')).toContainText("can't be undone");
  expect(deletes).toEqual([]);   // first press only asks
  await page.locator('#adel').click();
  await expect(page.locator('#cloud')).toBeHidden();
  expect(deletes).toEqual([['DELETE', 'Bearer ' + 'a'.repeat(64)]]);
  expect(await page.evaluate(() => localStorage.getItem('wrencher.tok'))).toBeNull();
  await expect(page.locator('#cbwho')).toHaveText('CLOCK IN TO SAVE');
  expect(errors).toEqual([]);
});
