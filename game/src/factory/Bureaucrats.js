// The factory's bureaucrats, ported from the original updateBurs()/brandish()/updateSpits() with the same numbers.
// They walk in from either edge on any floor. Half come to sabotage a machine, half to pee on him from above;
// all of them hang back at STANDOFF and spit when he's on their floor. A wrench waved within 30 px knocks a hit
// off; out of hits, they retreat and come back RETREAT_T seconds later.
// Not ported yet (they hang off systems the native scene doesn't have): voices, party card, cigarettes, ushanka
// block, frenzy double hits, score and skill coins, nuclear-plant menders, knocked-down state.
import { FY, LADDERS, RANKS, RANK_PAL, BUR_HD, BUR2_HD, HD_LIST, GENERIC, RANK_LINES, FLINCH, RETREAT, SAB_LINES, SAB_DONE } from '../sprites/data.js';
import { shadePal, rowsTexture } from '../sprites/pixels.js';
import { W, STANDOFF, SPIT_RANGE, RETREAT_T, SPIT_DMG, SPIT_EVERY, BLADDER, DOUSE_DPS, DOUSE_REACH, DOUSE_RUSH, DOUSE_WIND, SAB_RATE } from '../config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hex = c => parseInt(c.slice(1), 16);
const BUR_SHADE = HD_LIST.find(([low]) => low === 'BUR')[2];
const FLASH_PAL = { ...RANK_PAL[0], C: '#ffffff', D: '#dddddd' };
const PEE_LINES = ['Look up, comrade.', 'A gift from management.', 'Is raining, no?'];
const DRY_LINES = ['Is all I had.', 'Empty, comrade.', 'Out of ammunition.'];

export const maxBur = shift => Math.min(4, shift + 1);
export const spawnInterval = shift => Math.max(7, 16 - 2 * shift);
export function pickRank(shift) {
  const w = [[1, 0, 0], [0.7, 0.3, 0], [0.5, 0.35, 0.15], [0.35, 0.4, 0.25]][Math.min(shift - 1, 3)];
  const r = Math.random(); return r < w[0] ? 0 : r < w[0] + w[1] ? 1 : 2;
}

export function say(a, text, t) { a.bubble = { text, t }; }

// walk toward (tf, tx), taking the nearest ladder when the floor is wrong
export function moveAgent(a, tf, tx, speed, dt) {
  if (a.climb) {
    const ty = FY[a.climbTo], d = ty - a.y, st = speed * 0.8 * dt;
    if (Math.abs(d) <= st) { a.y = ty; a.f = a.climbTo; a.climb = null; } else a.y += Math.sign(d) * st;
    a.walkT += dt; return;
  }
  let gx = tx;
  if (a.f !== tf) {
    const up = tf > a.f; let lad = null, bd = 1e9;
    for (const l of LADDERS) if (up ? l.a === a.f : l.b === a.f) { const d = Math.abs(l.x - a.x); if (d < bd) { bd = d; lad = l; } }
    if (lad) {
      if (bd < 0.5) { a.x = lad.x; a.climb = lad; a.climbTo = up ? lad.b : lad.a; return; }
      gx = lad.x;
    }
  }
  const d = gx - a.x, st = speed * dt;
  if (Math.abs(d) <= st) a.x = gx; else { a.x += Math.sign(d) * st; a.face = Math.sign(d); a.walkT += dt; }
}

export class Bureaucrats {
  constructor(scene) {
    this.scene = scene;
    this.list = []; this.spits = []; this.parts = []; this.pops = [];
    this.spawnT = 6;
    for (let r = 0; r < 3; r++) for (const [n, rows] of [['a', BUR_HD], ['b', BUR2_HD]]) rowsTexture(scene, `bur:${r}:${n}`, rows, shadePal(RANK_PAL[r], BUR_SHADE));
    for (const [n, rows] of [['a', BUR_HD], ['b', BUR2_HD]]) rowsTexture(scene, `bur:flash:${n}`, rows, shadePal(FLASH_PAL, BUR_SHADE));
    this.sprites = [];
    this.under = scene.add.graphics().setDepth(8);   // foot shadows
    this.over = scene.add.graphics().setDepth(12);   // hit pips, spit, the stream, splashes
  }

  enter(a) {
    const f = Math.floor(Math.random() * 3), left = Math.random() < 0.5;
    Object.assign(a, { f, y: FY[f], x: left ? -8 : W + 8, face: left ? 1 : -1, state: 'approach', goal: Math.random() < 0.5 ? 'sabotage' : 'pee', target: null,
      hits: RANKS[a.rank].hits, bladder: BLADDER[a.rank], empty: false, climb: null, flinch: 0, lineT: 0.4, bubble: null, spitT: 0.8, hawk: 0, douseOn: false });
  }

  spawn(rank) { const a = { rank, walkT: 0 }; this.enter(a); this.list.push(a); return a; }

  // somebody heckling on his floor, or peeing on him, stops his dignity coming back
  heckled() { const P = this.scene.P; return this.list.some(a => (a.state === 'heckle' && a.f === P.f) || a.state === 'douse'); }

  // a threat close by on his floor: the camera won't zoom in on a repair
  threat(dist) { const P = this.scene.P; return this.list.some(a => (a.state === 'approach' || a.state === 'heckle' || a.state === 'sabotage') && a.f === P.f && Math.abs(a.x - P.x) < dist); }

  // his wrench wave: the nearest bureaucrat in front of him within 30 px loses a hit
  brandish(dir) {
    const P = this.scene.P;
    let tgt = null, bd = 99;
    for (const a of this.list) {
      if ((a.state === 'approach' || a.state === 'heckle' || a.state === 'sabotage') && a.f === P.f && !a.climb && !P.climb) {
        const dx = (a.x - P.x) * dir; if (dx > -2 && dx < 30 && dx < bd) { bd = dx; tgt = a; }
      }
    }
    if (!tgt) return null;
    tgt.hits -= 1; tgt.flinch = 0.25; tgt.x += dir * 4; tgt.face = -dir;
    if (tgt.hits <= 0) { tgt.state = 'retreat'; say(tgt, pick(RETREAT), 2.2); }
    else say(tgt, pick(FLINCH), 0.9);
    return tgt;
  }

  update(dt) {
    const s = this.scene, shift = s.shift;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      if (this.list.length < maxBur(shift)) this.spawn(pickRank(shift));
      this.spawnT = spawnInterval(shift);
    }
    for (const a of this.list) this.think(a, dt);
    this.updateSpits(dt);
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.pops) { p.t -= dt; p.y -= 12 * dt; }
    this.pops = this.pops.filter(p => p.t > 0);
  }

  think(a, dt) {
    const s = this.scene, P = s.P, machines = s.machines;
    if (a.bubble) { a.bubble.t -= dt; if (a.bubble.t <= 0) a.bubble = null; }
    if (a.state === 'gone') { a.timer -= dt; if (a.timer <= 0) this.enter(a); return; }
    if (a.flinch > 0) { a.flinch -= dt; return; }
    const sp = RANKS[a.rank].speed;
    if (a.state === 'retreat') {
      if (a.climb) { moveAgent(a, a.climbTo, a.x, 50, dt); return; }
      moveAgent(a, a.f, a.x < W / 2 ? -10 : W + 10, 50, dt);
      if (a.x <= -9 || a.x >= W + 9) { a.state = 'gone'; a.timer = RETREAT_T; a.bubble = null; }
      return;
    }
    if (a.goal === 'sabotage' && a.state === 'approach') {
      let m = a.target;
      if (!m || m.broken) { const ok = machines.filter(q => !q.broken); m = a.target = ok.length ? pick(ok) : null; }
      if (!m) { a.state = 'retreat'; return; }
      const sx = m.x + (a.x < m.x ? -9 : 9);
      moveAgent(a, m.f, sx, sp, dt);
      if (!a.climb && a.f === m.f && Math.abs(a.x - sx) < 1) { a.state = 'sabotage'; a.clonkT = 0.4; say(a, pick(SAB_LINES), 1.8); }
      return;
    }
    if (a.state === 'sabotage') {
      const m = a.target;
      if (!m || m.broken) { a.state = 'retreat'; say(a, pick(SAB_DONE), 2); return; }
      a.face = m.x > a.x ? 1 : -1;
      m.health = Math.max(0, m.health - SAB_RATE * dt);   // the scene's decay breaks it at 0
      if (m.health < 60) m.dirty = true;
      a.clonkT -= dt;
      if (a.clonkT <= 0) { a.clonkT = 0.55; a.walkT += 0.13; this.spark(m.x - a.face * 6, FY[m.f] - 9, 2); }
      return;
    }
    if (a.goal === 'pee' && !a.empty && (a.state === 'approach' || a.state === 'heckle') && !a.climb && P.climb && a.f === P.climb.b) {
      a.state = 'douse'; a.dLad = P.climb; a.douseT = DOUSE_WIND; a.drip = 0; a.dmgAcc = 0; a.side = a.x < a.dLad.x ? -1 : 1;
      say(a, pick(PEE_LINES), 1.6);
    }
    if (a.state === 'douse' && !a.dLad) {
      // overhead: standing on the floor right above him, aiming through the girders
      if (P.climb || a.climb || a.f !== P.f + 1 || Math.abs(a.x - P.x) > 18) { a.state = 'approach'; a.douseOn = false; return; }
      const sx = P.x + a.side * 5;
      if (Math.abs(a.x - sx) > 0.5) { a.x += Math.sign(sx - a.x) * Math.min(Math.abs(sx - a.x), sp * 1.4 * dt); a.walkT += dt; }
      a.face = -a.side; a.douseT -= dt; a.douseOn = a.douseT <= 0 && Math.abs(a.x - P.x) <= DOUSE_REACH;
      if (a.douseOn) this.douseHit(a, dt);
      return;
    }
    if (a.state === 'douse') {
      const l = a.dLad;
      if (P.climb !== l || a.f !== l.b) { a.state = 'approach'; a.douseOn = false; return; }
      const sx = l.x + a.side * 7;
      if (Math.abs(a.x - sx) > 0.5) { a.x += Math.sign(sx - a.x) * Math.min(Math.abs(sx - a.x), DOUSE_RUSH * dt); a.walkT += dt; }
      a.face = -a.side;
      a.douseT -= dt; a.douseOn = a.douseT <= 0 && Math.abs(a.x - l.x) <= DOUSE_REACH;
      if (a.douseOn && P.y > FY[l.b] + 2) this.douseHit(a, dt);
      return;
    }
    if (a.state === 'approach' && a.goal === 'pee' && !a.empty && P.f < 2 && a.f !== P.f && !P.climb) {
      // not on his floor: find a way to get right above him
      moveAgent(a, P.f + 1, P.x, sp * 1.2, dt);
      if (!a.climb && a.f === P.f + 1 && Math.abs(a.x - P.x) < 10) {
        a.state = 'douse'; a.dLad = null; a.douseT = DOUSE_WIND; a.drip = 0; a.dmgAcc = 0; a.side = a.x < P.x ? -1 : 1;
        say(a, pick(PEE_LINES), 1.6);
      }
      return;
    }
    if (a.state === 'approach') {
      moveAgent(a, P.f, P.x + (a.x < P.x ? -STANDOFF : STANDOFF), sp, dt);
      if (!a.climb && !P.climb && a.f === P.f && Math.abs(a.x - P.x) <= STANDOFF + 6) { a.state = 'heckle'; a.lineT = 0; }
    } else if (a.state === 'heckle') {
      a.face = P.x > a.x ? 1 : -1;
      if (a.f !== P.f || P.climb || Math.abs(a.x - P.x) > SPIT_RANGE) a.state = 'approach';
      a.lineT -= dt;
      // the native build has no voices yet, so they say the written lines (the original's no-voice fallback)
      if (a.lineT <= 0) { a.lineT = 3.6; say(a, pick(GENERIC.concat(RANK_LINES[a.rank])), 3); }
    }
    if ((a.state === 'approach' || a.state === 'heckle') && !a.climb && !P.climb && a.f === P.f && Math.abs(a.x - P.x) <= SPIT_RANGE) {
      a.spitT -= dt;
      if (a.hawk <= 0 && a.spitT <= 0.35) a.hawk = 0.35;
      if (a.hawk > 0) a.hawk -= dt;
      if (a.spitT <= 0) {
        a.spitT = SPIT_EVERY[a.rank]; a.hawk = 0; a.face = P.x > a.x ? 1 : -1;
        const x0 = a.x + a.face * 4, tx = P.x, dist = Math.abs(tx - x0);
        this.spits.push({ x0, y0: a.y - 10, tx, ty: P.y - 9, f: a.f, t: 0, dur: clamp(dist / 110, 0.18, 0.45), dmg: SPIT_DMG[a.rank], src: a });
      }
    } else if (a.spitT < 0.6) a.spitT = 0.6;
  }

  douseHit(a, dt) {
    const P = this.scene.P, st = this.scene.state;
    const dmg = Math.min(a.bladder, DOUSE_DPS[a.rank] * dt);
    a.bladder -= dmg;
    st.dignity = Math.max(0, st.dignity - dmg); a.dmgAcc += dmg; P.splatT = 0.6; P.sweat = 0.5;
    a.drip -= dt;
    if (a.drip <= 0) {
      a.drip = 0.14;
      for (let i = 0; i < 2; i++) this.parts.push({ x: P.x + (Math.random() - 0.5) * 6, y: P.y - 15, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 16, life: 0.35, c: 0xf9db42, g: 90 });
    }
    if (a.dmgAcc >= 10 || (a.bladder <= 0 && a.dmgAcc >= 1)) { this.pop(P.x + a.side * 10, P.y - 22, `-${Math.round(a.dmgAcc)}`, '#f9db42'); a.dmgAcc = 0; }
    if (a.bladder <= 0) { a.empty = true; a.state = 'approach'; a.douseOn = false; say(a, pick(DRY_LINES), 1.6); }
  }

  updateSpits(dt) {
    const P = this.scene.P, st = this.scene.state;
    for (const sp of this.spits) {
      sp.t += dt;
      if (sp.t >= sp.dur && !sp.done) {
        sp.done = true;
        const hitP = !P.climb && P.f === sp.f && Math.abs(P.x - sp.tx) < 6;
        if (hitP) {
          st.dignity = Math.max(0, st.dignity - sp.dmg); P.splatT = 0.6; P.sweat = 0.5; this.pop(P.x, P.y - 22, `-${sp.dmg} DIGNITY`, '#bfe98c');
          for (let i = 0; i < 5; i++) this.parts.push({ x: P.x, y: P.y - 10, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 20, life: 0.4, c: 0xd3eea9, g: 80 });
        } else for (let i = 0; i < 4; i++) this.parts.push({ x: sp.tx, y: FY[sp.f] - 1, vx: (Math.random() - 0.5) * 24, vy: -Math.random() * 14, life: 0.35, c: 0xd3eea9, g: 90 });
      }
    }
    this.spits = this.spits.filter(sp => !sp.done);
  }

  spark(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, life: 0.3, c: 0xffe575, g: 120 }); }
  pop(x, y, text, color) { this.pops.push({ x, y, text, color, t: 1.2 }); }

  draw(t, hopAt) {
    const P = this.scene.P, u = this.under, g = this.over;
    u.clear(); g.clear();
    const live = this.list.filter(a => a.state !== 'gone');
    while (this.sprites.length < live.length) this.sprites.push(this.scene.add.image(0, 0, 'bur:0:a').setOrigin(0.5, 1).setScale(0.5).setDepth(9));
    this.sprites.forEach((img, i) => img.setVisible(i < live.length));
    live.forEach((a, i) => {
      const flash = a.flinch > 0 && Math.floor(t * 30) % 2;
      const fr = (Math.floor(a.walkT * 8) % 2) ? 'b' : 'a';
      const x = Math.round(a.x), y = Math.round(a.y) + (a.climb ? 0 : hopAt(a.f, a.x));
      this.sprites[i].setTexture(`bur:${flash ? 'flash' : a.rank}:${fr}`).setFlipX(a.face < 0).setPosition(x, y);
      if (!a.climb) { u.fillStyle(0x000000, 0.32); u.fillRect(x - 4.5, Math.round(a.y), 9, 1); }
      if (a.hawk > 0) { g.fillStyle(0xf8a88b); g.fillRect(x + (a.face > 0 ? 3 : -4), y - 10, 2, 2); }
      if (a.state !== 'retreat') {
        g.fillStyle(hex(RANKS[a.rank].coat));
        const n = a.hits, w = n * 2 - 1;
        for (let k = 0; k < n; k++) g.fillRect(x - Math.floor(w / 2) + k * 2, y - 18, 1, 2);
      }
      if (a.state === 'douse' && a.douseOn) {
        const x0 = x + a.face * 3, y0 = Math.round(a.y) - 6, x1 = P.x + a.side, y1 = P.y - 15;
        const n = Math.max(8, Math.round(Math.abs(y1 - y0) / 1.5));
        for (let k = 0; k <= n; k++) {
          const q = k / n, wob = (Math.floor(t * 40 + k) % 3) - 1;
          const px = x0 + (x1 - x0) * Math.sqrt(q) + (q > 0.2 ? wob * 0.6 : 0), py = y0 + (y1 - y0) * q * q - Math.sin(q * Math.PI) * 2;
          g.fillStyle((k + Math.floor(t * 30)) % 4 ? 0xf9db42 : 0xfff4a7); g.fillRect(Math.round(px), Math.round(py), 2, 1);
        }
        g.fillStyle(0xf9db42); g.fillRect(Math.round(x1) - 2, Math.round(y1) - 1, 5, 1);
      }
    });
    for (const sp of this.spits) {
      const pos = k => [sp.x0 + (sp.tx - sp.x0) * k, sp.y0 + (sp.ty - sp.y0) * k - Math.sin(k * Math.PI) * 6];
      const k = clamp(sp.t / sp.dur, 0, 1), [x, y] = pos(k), dir = Math.sign(sp.tx - sp.x0) || 1;
      g.fillStyle(0xa4d468);
      for (let j = 1; j <= 3; j++) { const [px, py] = pos(Math.max(0, k - j * 0.09)); g.fillRect(Math.round(px), Math.round(py), 1, 1); }
      const gx = Math.round(x), gy = Math.round(y);
      g.fillRect(gx - 1, gy - 1, 4, 3);
      g.fillStyle(0xe2f6ba); g.fillRect(gx + (dir > 0 ? 1 : 0), gy - 1, 2, 1);
      g.fillStyle(0x77b53a); g.fillRect(gx - dir, gy + 1, 2, 1);
    }
    for (const p of this.parts) { g.fillStyle(p.c); g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  }
}
