// Screen-space layer over the game: the on-screen stick and WRENCH button (touch only), plus the clock.
import Phaser from 'phaser';
import VirtualJoystick from 'phaser3-rex-plugins/plugins/virtualjoystick.js';

export class Hud extends Phaser.Scene {
  constructor() { super('hud'); }

  create() {
    const controls = this.registry.get('controls');
    const { width: w, height: h } = this.scale;
    const touch = this.sys.game.device.input.touch || new URLSearchParams(location.search).has('touch');
    this.input.addPointer(2);   // stick thumb + button thumb + one spare

    if (touch) {
      const R = 46;
      const base = this.add.circle(0, 0, R, 0xffffff, 0.08).setStrokeStyle(2, 0xffffff, 0.35);
      const thumb = this.add.circle(0, 0, 20, 0xffffff, 0.35);
      this.stick = new VirtualJoystick(this, { x: 72, y: h - 72, radius: R, base, thumb, dir: '8dir', forceMin: 0, fixed: true });
      this.stick.on('update', () => {
        controls.stick = { x: this.stick.forceX / R, y: this.stick.forceY / R };
        if (!this.stick.force) controls.stick = { x: 0, y: 0 };
      });
      this.stick.on('pointerup', () => { controls.stick = { x: 0, y: 0 }; });

      const btn = this.add.circle(w - 70, h - 72, 38, 0xe7252f, 0.55).setStrokeStyle(3, 0xf4cf49, 0.9).setInteractive();
      this.add.text(w - 70, h - 72, 'WRENCH', { fontFamily: '"Press Start 2P", monospace', fontSize: '9px', color: '#fff4d9' }).setOrigin(0.5);
      const down = () => { controls.buttonDown(); btn.setFillStyle(0xf1454f, 0.8); };
      const up = () => { controls.buttonUp(); btn.setFillStyle(0xe7252f, 0.55); };
      btn.on('pointerdown', down); btn.on('pointerup', up); btn.on('pointerout', up);
      // all fingers up: release both, so a lost touch can never leave him running
      this.input.on('pointerup', () => { if (!this.input.manager.pointers.some(p => p.isDown)) { up(); controls.stick = { x: 0, y: 0 }; } });
    }

    this.clock = this.add.text(w / 2, 6, '', { fontFamily: '"Press Start 2P", monospace', fontSize: '12px', color: '#ffffff' }).setOrigin(0.5, 0);
    this.label = this.add.text(8, 6, 'PHASER PREVIEW', { fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#a89bc2' });
    // dignity, top right, as in the original HUD
    this.dignity = this.add.text(w - 8, 6, '', { fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#f9edd0' }).setOrigin(1, 0);
    this.dignityBar = this.add.graphics();
    this.bubbles = []; this.pops = [];
  }

  // a pool of text objects, one per speech bubble or floating number on screen this frame
  pooled(pool, n, make) {
    while (pool.length < n) pool.push(make());
    pool.forEach((o, i) => o.setVisible(i < n));
    return pool;
  }

  drawWorldText() {
    const f = this.scene.get('factory');
    if (!f || !f.burs || !this.scene.isActive('factory')) return;
    const cam = f.cameras.main, w = this.scale.width, h = this.scale.height;
    const toScreen = (x, y) => [(x - cam.worldView.x) * cam.zoom, (y - cam.worldView.y) * cam.zoom];
    const says = f.burs.list.filter(a => a.bubble && a.state !== 'gone').map(a => ({ x: a.x, y: a.y - 18, text: a.bubble.text, grawlix: false }));
    if (f.P.bubble) says.push({ x: f.P.x, y: f.P.y - 18, text: f.P.bubble.text, grawlix: true });
    const font = { fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#19142c', backgroundColor: '#f9edd0', padding: { x: 5, y: 5 }, wordWrap: { width: 150 }, lineSpacing: 4 };
    const bs = this.pooled(this.bubbles, says.length, () => this.add.text(0, 0, '', font).setOrigin(0.5, 1));
    says.forEach((b, i) => {
      const [sx, sy] = toScreen(b.x, b.y), t = bs[i].setText(b.text).setColor(b.grawlix ? '#e7252f' : '#19142c');
      const hw = t.width / 2;
      t.setPosition(Math.max(hw + 4, Math.min(w - hw - 4, sx)), Math.max(t.height + 4, Math.min(h - 4, sy)));
    });
    const pops = f.burs.pops;
    const ps = this.pooled(this.pops, pops.length, () => this.add.text(0, 0, '', { fontFamily: '"Press Start 2P", monospace', fontSize: '8px', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5, 1));
    pops.forEach((p, i) => { const [sx, sy] = toScreen(p.x, p.y); ps[i].setText(p.text).setColor(p.color).setPosition(sx, sy).setAlpha(Math.min(1, p.t * 2)); });
  }

  update() {
    const g = this.registry.get('state');
    if (g) this.clock.setText(`0:${String(Math.max(0, Math.ceil(g.time))).padStart(2, '0')}`);
    if (g && g.dignity !== undefined) {
      const w = this.scale.width, d = Math.round(g.dignity), bar = this.dignityBar;
      this.dignity.setText(`DIGNITY ${d}`).setColor(d < 35 ? '#ff6b5b' : '#f9edd0');
      bar.clear(); bar.fillStyle(0x000000, 0.6); bar.fillRect(w - 90, 18, 82, 6);
      bar.fillStyle(d < 35 ? 0xff4949 : 0x86ff92); bar.fillRect(w - 89, 19, 80 * d / 100, 4);
    }
    this.drawWorldText();
  }
}
