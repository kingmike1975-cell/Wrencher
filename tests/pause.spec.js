// Pause and the home-screen / offline app: leaving the app freezes the shift, the II button and BACK TO WORK
// work, and once opened online the game starts again with the network off.
import { test, expect } from '@playwright/test';

for (const [name, base] of [['original', '/'], ['phaser', '/next/']]) {
  test(`${name}: leaving the app pauses the shift, BACK TO WORK resumes it`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(base);
    await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
    await page.evaluate(() => window.__wrencher.levels.find(l => l[0] === 'FACTORY')[1](1));
    await page.waitForFunction(() => window.__wrencher.G.phase === 'play', null, { timeout: 15_000 });
    await expect(page.locator('#pause')).toBeVisible();

    // the phone goes to the home screen
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('#pausecard')).toBeVisible();
    await expect(page.locator('#pause')).toBeHidden();
    const t0 = await page.evaluate(() => window.__wrencher.G.time);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__wrencher.G.time)).toBe(t0);

    // back in the app: the card waits for a tap
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#resume').click();
    await expect(page.locator('#pausecard')).toBeHidden();
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.__wrencher.G.time)).toBeLessThan(t0);

    // the II button pauses, the wrench key goes back to work
    await page.locator('#pause').click();
    await expect(page.locator('#pausecard')).toBeVisible();
    await page.waitForTimeout(700);
    await page.keyboard.down('Space'); await page.waitForTimeout(100); await page.keyboard.up('Space');
    await expect(page.locator('#pausecard')).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test('the title screen never shows the pause button', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
  await page.waitForTimeout(800);
  await expect(page.locator('#pause')).toBeHidden();
});

test('installs as a home-screen app and starts offline', async ({ page, context }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('fullscreen');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  expect((await page.request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);

  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();   // now the worker controls the page and caches what it loads
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
  await page.waitForTimeout(1500);

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase, null, { timeout: 15_000 });
  await context.setOffline(false);
});
