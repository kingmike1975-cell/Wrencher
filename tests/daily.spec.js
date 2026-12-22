// The daily shift: the card opens from the title, shows the day's board, a run ends on the SHIFT OVER card with the
// score posted, and the game's dice go back to normal. The server is stubbed here.
import { test, expect } from '@playwright/test';

test('daily shift: board, a seeded run, score posted', async ({ page }) => {
  const errors = [], posted = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/api/ping', r => r.fulfill({ json: { ok: true, cloud: true } }));
  await page.route('**/api/save', r => r.fulfill({ json: { name: 'Tester', save: null } }));
  await page.route('**/api/daily**', r => {
    if (r.request().method() === 'POST') { posted.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); }
    return r.fulfill({ json: { day: 'x', players: 2, top: [{ name: 'Boris', score: 9000 }, { name: 'Tester', score: 100 }], me: { name: 'Tester', score: 100, rank: 2 } } });
  });
  await page.addInitScript(() => { localStorage.setItem('wrencher.tok', 'a'.repeat(64)); localStorage.setItem('wrencher.name', 'Tester'); });
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  await page.waitForTimeout(500);
  await expect(page.locator('#dailybtn')).toBeVisible();
  await page.locator('#dailybtn').click();
  await expect(page.locator('#cloud h1')).toHaveText('DAILY SHIFT');
  await expect(page.locator('#cloud .board')).toContainText('Boris');

  // the same day gives the same dice
  const rolls = await page.evaluate(() => {
    const w = window.__wrencher, day = '2026-12-22';
    const a = (w.startDaily(day), [Math.random(), Math.random()]); w.G.daily && (w.G.time = 0);
    return a;
  });
  await page.waitForFunction(() => window.__wrencher.G.phase === 'attract' && !window.__wrencher.daily());
  const again = await page.evaluate(() => { window.__wrencher.startDaily('2026-12-22'); return [Math.random(), Math.random()]; });
  expect(again).toEqual(rolls);

  await page.locator('#cloud #dx').click().catch(() => {});
  await page.evaluate(() => { window.__wrencher.G.score = 4321; window.__wrencher.G.time = 0; });
  await expect(page.locator('#cloud h1')).toHaveText('SHIFT OVER');
  await expect.poll(() => posted.length).toBeGreaterThan(0);
  // the score plus the whistle's bonus for machines still running
  expect(posted.at(-1).day).toBe('2026-12-22');
  expect(posted.at(-1).score).toBeGreaterThanOrEqual(4321);
  // dice are back to normal
  expect(await page.evaluate(() => Math.random === Math.random && window.__wrencher.daily())).toBe(null);
  expect(errors).toEqual([]);
});
