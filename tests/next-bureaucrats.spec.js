// Playtest for the native factory's bureaucrats at /next/?native: they walk in, heckle and spit on his floor,
// a wrench wave knocks hits off and sends them away, a saboteur wears a machine down, and one pees down a ladder.
import { test, expect } from '@playwright/test';

async function boot(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/next/?native');
  await page.waitForFunction(() => window.__wrencherNext?.factory()?.burs, null, { timeout: 20_000 });
  // no random arrivals: each test places its own
  await page.evaluate(() => { window.__wrencherNext.factory().burs.spawnT = 1e9; });
  return errors;
}
// put one bureaucrat of `rank` at (x, floor f) in a given state and goal
const place = (page, o) => page.evaluate(o => {
  const b = window.__wrencherNext.factory().burs;
  const a = b.spawn(o.rank || 0); Object.assign(a, { f: o.f || 0, y: [164, 116, 68][o.f || 0], x: o.x, goal: o.goal || 'pee' });
  return b.list.length - 1;
}, o);
const bur = (page, i) => page.evaluate(i => { const a = window.__wrencherNext.factory().burs.list[i]; return { state: a.state, x: a.x, f: a.f, hits: a.hits, bubble: a.bubble && a.bubble.text }; }, i);
const dignity = page => page.evaluate(() => window.__wrencherNext.factory().state.dignity);

test('a bureaucrat on his floor stands off, heckles and spits away his dignity', async ({ page }) => {
  const errors = await boot(page);
  const i = await place(page, { x: 20, goal: 'pee', rank: 2 });
  await page.waitForFunction(i => window.__wrencherNext.factory().burs.list[i].state === 'heckle', i, { timeout: 8000 });
  const a = await bur(page, i);
  expect(Math.abs(a.x - 150)).toBeLessThanOrEqual(64);
  await page.waitForFunction(() => window.__wrencherNext.factory().state.dignity < 60, null, { timeout: 8000 });
  await page.screenshot({ path: 'test-results/next-heckle.png' });
  expect(errors).toEqual([]);
});

test('waving the wrench at a clerk three times sends him off, and he comes back later', async ({ page }) => {
  const errors = await boot(page);
  const i = await place(page, { x: 170, goal: 'pee' });
  await page.evaluate(i => { const a = window.__wrencherNext.factory().burs.list[i]; a.state = 'heckle'; a.spitT = 99; }, i);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(i => { const f = window.__wrencherNext.factory(); f.burs.list[i].x = f.P.x + 15; f.burs.list[i].spitT = 99; }, i);
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(100); await page.keyboard.up('ArrowRight');
    await page.keyboard.down('Space'); await page.waitForTimeout(100); await page.keyboard.up('Space');
    await page.waitForTimeout(350);
  }
  let a = await bur(page, i);
  expect(a.hits).toBeLessThanOrEqual(0);
  expect(['retreat', 'gone']).toContain(a.state);
  await page.waitForFunction(i => window.__wrencherNext.factory().burs.list[i].state === 'gone', i, { timeout: 10_000 });
  await page.evaluate(i => { window.__wrencherNext.factory().burs.list[i].timer = 0.05; }, i);
  await page.waitForTimeout(300);
  a = await bur(page, i);
  expect(a.state).not.toBe('gone');
  expect(a.hits).toBe(3);
  expect(errors).toEqual([]);
});

test('a saboteur walks to a machine and wears it down', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { const f = window.__wrencherNext.factory(); f.P.x = 300; f.P.f = 2; f.P.y = 68; for (const m of f.machines) m.rate = 0; });
  const i = await place(page, { x: 90, goal: 'sabotage' });
  await page.evaluate(i => { const f = window.__wrencherNext.factory(); f.burs.list[i].target = f.machines[0]; f.machines[0].health = 100; }, i);
  await page.waitForFunction(i => window.__wrencherNext.factory().burs.list[i].state === 'sabotage', i, { timeout: 8000 });
  await page.waitForTimeout(1500);
  const h = await page.evaluate(() => window.__wrencherNext.factory().machines[0].health);
  expect(h).toBeLessThan(97);
});

test('someone heckling him stops the repair', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { const f = window.__wrencherNext.factory(); f.P.x = 108; f.machines[0].health = 20; f.machines[0].rate = 0; });
  const i = await place(page, { x: 160, goal: 'pee' });
  await page.evaluate(i => { const a = window.__wrencherNext.factory().burs.list[i]; a.state = 'heckle'; a.spitT = 99; }, i);
  await page.keyboard.down('Space'); await page.waitForTimeout(1000);
  const h = await page.evaluate(() => window.__wrencherNext.factory().machines[0].health);
  await page.keyboard.up('Space');
  expect(h).toBeLessThan(22);
});

test('a bureaucrat upstairs pees down the ladder he is climbing', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { window.__wrencherNext.factory().P.x = 56; });
  const i = await place(page, { x: 90, f: 1, goal: 'pee', rank: 2 });
  await page.evaluate(i => { window.__wrencherNext.factory().burs.list[i].spitT = 99; }, i);
  // climb partway and hold there
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(400); await page.keyboard.up('ArrowUp');
  await page.waitForFunction(i => window.__wrencherNext.factory().burs.list[i].state === 'douse', i, { timeout: 4000 });
  await page.waitForFunction(() => window.__wrencherNext.factory().state.dignity < 95, null, { timeout: 4000 });
  await page.screenshot({ path: 'test-results/next-douse.png' });
  expect(errors).toEqual([]);
});
