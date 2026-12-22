// The SETTINGS card: volumes, left-handed controls and reduced flashing are saved on the phone and applied.
import { test, expect } from '@playwright/test';

for (const [name, base] of [['original', '/'], ['phaser', '/next/?touch']]) {
  test(`${name}: settings open from the pause card and stick across a reload`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(base);
    await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
    await page.evaluate(() => window.__wrencher.levels.find(l => l[0] === 'FACTORY')[1](1));
    await page.waitForFunction(() => window.__wrencher.G.phase === 'play', null, { timeout: 15_000 });
    await page.locator('#pause').click();
    await page.locator('#psettings').click();
    await expect(page.locator('#cloud h1')).toHaveText('SETTINGS');

    await page.locator('input[data-k="music"]').fill('30');
    await page.locator('[data-t="lefty"]').click();
    await page.locator('[data-t="calm"]').click();
    await expect(page.locator('[data-t="lefty"]')).toHaveText('LEFT-HANDED: ON');
    expect(await page.evaluate(() => document.body.classList.contains('lefty'))).toBe(true);
    if (base === '/') {
      const stick = await page.locator('#stick').boundingBox(), act = await page.locator('#act').boundingBox();
      expect(stick.x).toBeGreaterThan(act.x);
    }
    await page.locator('#setx').click();
    await expect(page.locator('#cloud')).toBeHidden();
    await expect(page.locator('#pausecard')).toBeVisible();   // still paused underneath

    await page.reload();
    await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase);
    const s = await page.evaluate(() => window.__wrencher.settings);
    expect(s).toMatchObject({ music: 0.3, lefty: true, calm: true });
    expect(await page.evaluate(() => document.body.classList.contains('lefty'))).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('the title screen has a SETTINGS link even without the cloud', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__wrencher && window.__wrencher.G.phase === 'attract');
  await expect(page.locator('#setbtn')).toBeVisible({ timeout: 5000 });
  await page.locator('#setbtn').click();
  await expect(page.locator('#cloud h1')).toHaveText('SETTINGS');
  expect(await page.evaluate(() => window.__wrencher.G.phase)).toBe('attract');
});
