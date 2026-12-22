// Commendation stamps: earned at the whistle, shown in the STAMP BOOK, remembered on the phone.
import { test, expect } from '@playwright/test';

test('a clean shift earns stamps and the book shows them', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  await page.evaluate(() => window.__wrencher.levels.find(l => l[0] === 'FACTORY')[1](1));
  await page.waitForFunction(() => window.__wrencher.G.phase === 'play', null, { timeout: 15_000 });
  await page.evaluate(() => { window.__wrencher.G.time = 0; });
  await expect(page.locator('#stamptoast')).toContainText('FIRST SHIFT');
  await expect(page.locator('#stamptoast')).toContainText('ZERO DEFECTS', { timeout: 4000 });
  const got = await page.evaluate(() => window.__wrencher.stamps());
  expect(got.shift).toBeTruthy();
  expect(got.clean).toBeTruthy();   // nothing had time to break

  await page.reload();
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  await page.waitForTimeout(500);
  await page.locator('#stampbtn').click();
  await expect(page.locator('#cloud h1')).toHaveText('STAMP BOOK');
  await expect(page.locator('#cloud .st.got')).toContainText(['FIRST SHIFT', 'ZERO DEFECTS']);
  expect(errors).toEqual([]);
});
