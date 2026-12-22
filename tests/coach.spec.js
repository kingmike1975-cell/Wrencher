// The first-shift coach: on the factory floor the ghost controls show until Wrencher has walked and fixed a machine,
// and once learned they stay learned on this phone.
import { test, expect } from '@playwright/test';

test('the coach teaches walking and fixing, once', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
  const startFactory = () => page.evaluate(() => window.__wrencher.levels.find(l => l[0] === 'FACTORY')[1](1));
  await startFactory();
  await page.waitForFunction(() => window.__wrencher.G.phase === 'play', null, { timeout: 15_000 });
  await page.waitForTimeout(300);
  expect((await page.evaluate(() => window.__wrencher.coach())).lesson).toBe('walk');

  // walk right to the ground-floor machine; wear it down so it needs the wrench
  await page.evaluate(() => { for (const m of window.__wrencher.machines()) m.health = 40; });
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(1100); await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(300);
  const c = await page.evaluate(() => window.__wrencher.coach());
  expect(c.done.walk).toBe(true);
  expect(c.lesson).toBe('fix');

  await page.keyboard.down('Space'); await page.waitForTimeout(2200); await page.keyboard.up('Space');
  expect((await page.evaluate(() => window.__wrencher.coach())).done.fix).toBe(true);

  // a new visit doesn't teach it again
  await page.reload();
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
  await startFactory();
  await page.waitForFunction(() => window.__wrencher.G.phase === 'play', null, { timeout: 15_000 });
  await page.waitForTimeout(300);
  expect((await page.evaluate(() => window.__wrencher.coach())).lesson).toBe(null);
  expect(errors).toEqual([]);
});
