// game.js — Ember Hull: night ice sea, tilted wreck, campfire, fishing, leaks, polar bears.
import { W, H, STEP, createLoop, createInput, box, frameBox, disc, ring, text, rngKit } from './engine.js';
const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
g.imageSmoothingEnabled = false;
const qs = new URLSearchParams(location.search);
const SHOT = (qs.get('shot') || '').toLowerCase();
const SEED = (Number(qs.get('seed')) || 7) >>> 0;
const rnd = rngKit(SEED);
const C = {
  night: '#050a14', night2: '#0a1524', night3: '#0f2134', star: '#9fb6cc', star2: '#e8f4ff',
  aur1: 'rgba(60,255,170,0.18)', aur2: 'rgba(120,255,205,0.24)', aur3: 'rgba(30,205,145,0.30)',
  sea1: '#061824', sea2: '#0a2331', sea3: '#103647',
  ice: '#eaf4f8', ice2: '#c3dae3', ice3: '#8fb1be', ice4: '#5f8290',
  hull: '#3b2a1c', hull2: '#57402a', hull3: '#74553a', deck: '#8a6640', deck2: '#71512f',
  ember: '#f0b26b', flame1: '#ffe6b0', flame2: '#ffab4a', flame3: '#e2542b',
  ink: '#0b0b12', paper: '#efe8d8', dim: '#93a5b0',
  bad: '#e05545', good: '#93d68f', bear: '#eef5f8', bear2: '#b7c9d3', bearInk: '#1b242b',
};
const DECK = { x: 104, y: 78, w: 112, h: 62 };
const FIREP = { x: 152, y: 112 };
const LEAKS = [{ x: 112, y: 96 }, { x: 208, y: 96 }, { x: 112, y: 132 }, { x: 208, y: 132 }, { x: 160, y: 88 }];
// floating ice plates: x, y, w, h, drift phase
const ICE = [
  { x: 4, y: 52, w: 62, h: 22, p: 0.4 }, { x: 240, y: 50, w: 74, h: 24, p: 1.9 },
  { x: 2, y: 120, w: 76, h: 40, p: 3.2 }, { x: 246, y: 116, w: 72, h: 46, p: 0.9 },
  { x: 30, y: 162, w: 92, h: 18, p: 2.4 }, { x: 214, y: 164, w: 86, h: 16, p: 4.1 },
  { x: 150, y: 44, w: 54, h: 14, p: 5.2 }, { x: 92, y: 60, w: 30, h: 10, p: 1.2 },
  { x: 196, y: 62, w: 36, h: 8, p: 2.8 }, { x: 70, y: 96, w: 18, h: 8, p: 3.7 },
];
let S = null;
let inp = null;
function say(msg, t = 1.6) { S.msg = msg; S.msgT = t; }
function reset() {
  S = {
    t: 0, frame: 0, phase: 'start', over: false, score: 0,
    wood: 6, fire: 22, hull: 100, wave: 1, waveT: 13, hunger: 78,
    px: 168, py: 126, face: -1, moving: false,
    fish: 0, fishing: false, leak: null, leakT: 7,
    atkCd: 0, cold: 0, starve: 0, invuln: 0,
    bears: [], embers: [], flakes: [], splash: [], pops: [],
    shake: 0, flash: 0, msg: 'JAGA API', msgT: 2.6,
    caught: 0, patched: 0, killed: 0,
  };
  for (let i = 0; i < 54; i++) S.flakes.push({ x: rnd.range(0, W), y: rnd.range(0, H), v: rnd.range(7, 20), d: rnd.range(0.3, 1.1), s: rnd.int(0, 1) });
  for (let i = 0; i < 8; i++) S.embers.push({ x: FIREP.x, y: FIREP.y - 3, vx: rnd.range(-4, 4), vy: rnd.range(-20, -8), life: rnd.range(0.4, 1.3) });
}
function hit(dmg, why) {
  if (S.over) return;
  S.hull = Math.max(0, S.hull - dmg);
  S.shake = 1; S.flash = 0.3; S.invuln = 0.7;
  if (why) say(why, 1.5);
  if (S.hull <= 0) { S.over = true; S.phase = 'end'; S.msg = 'LAMBUNG TENGGELAM'; S.msgT = 999; }
}
function puff(x, y, n, water) {
  for (let i = 0; i < n; i++) {
    const p = { x, y, vx: rnd.range(-30, 30), vy: rnd.range(-30, 2), life: rnd.range(0.3, 0.9) };
    (water ? S.splash : S.embers).push(p);
  }
}
function spawnWave() {
  const n = Math.min(1 + Math.floor(S.wave / 2), 4);
  for (let i = 0; i < n; i++) {
    const side = rnd.int(0, 3);
    const p = [
      { x: rnd.range(24, W - 24), y: 16 }, { x: rnd.range(24, W - 24), y: H - 12 },
      { x: 12, y: rnd.range(34, H - 30) }, { x: W - 12, y: rnd.range(34, H - 30) },
    ][side];
    S.bears.push({ x: p.x, y: p.y, hp: 2 + (S.wave > 4 ? 1 : 0), t: rnd.range(0, 6), stun: 0 });
  }
  S.waveT = Math.max(9, 15 - S.wave);
  say('BERUANG ES DATANG', 2);
}
function nearestBear(r) {
  let best = null, bd = r;
  for (const b of S.bears) {
    const d = Math.hypot(b.x - S.px, b.y - S.py);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function act(dt, heldAct, tapAct) {
  const near = (p, r) => Math.hypot(S.px - p.x, S.py - p.y) < r;
  S.fishing = false;
  if (S.atkCd > 0) S.atkCd -= dt;
  if (S.leak && near(S.leak, 17)) {
    if (tapAct && S.wood > 0) {
      S.wood--; S.patched++; S.hull = Math.min(100, S.hull + 12); S.score += 8;
      S.leak = null; S.leakT = rnd.range(9, 14); puff(S.px, S.py, 8, true); say('LAMBUNG DITAMBAL', 1.6);
    }
    return;
  }
  if (near(FIREP, 24)) {
    if (tapAct && S.wood > 0 && S.fire < 58) {
      S.wood--; S.fire = Math.min(60, S.fire + 15); S.score += 2; puff(FIREP.x, FIREP.y - 6, 5, false); say('KAYU MASUK API', 1.2);
    }
    return;
  }
  if (S.px > 190 && S.py > 126) {
    if (heldAct) {
      S.fishing = true; S.fish += dt; S.hunger = Math.max(0, S.hunger - dt * 1.2);
      if (S.fish >= 2.6) { S.fish = 0; S.hunger = Math.min(100, S.hunger + 26); S.score += 10; S.caught++; puff(S.px, S.py, 6, true); say('DAPAT IKAN', 1.6); }
    } else S.fish = Math.max(0, S.fish - dt * 0.6);
    return;
  }
  const b = nearestBear(26);
  if (tapAct && b && S.atkCd <= 0) {
    b.hp--; b.stun = 0.5; S.atkCd = 0.35; b.x += (b.x - S.px) * 0.4; b.y += (b.y - S.py) * 0.4;
    S.score += 6; puff(b.x, b.y, 5, false);
    if (b.hp <= 0) { S.killed++; S.score += 10; say('BERUANG MUNDUR', 1.4); }
  }
}
function particles(dt) {
  for (const p of S.embers) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 12 * dt; }
  S.embers = S.embers.filter((p) => p.life > 0 && p.y > -8);
  for (const p of S.splash) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; }
  S.splash = S.splash.filter((p) => p.life > 0 && p.y < H + 4);
  const rate = S.fire > 0 ? 5 + S.fire * 0.3 : 0;
  if (rnd.next() < rate * dt) S.embers.push({ x: FIREP.x + rnd.range(-3, 3), y: FIREP.y - 4, vx: rnd.range(-7, 7), vy: rnd.range(-28, -12), life: rnd.range(0.5, 1.4) });
  for (const f of S.flakes) {
    f.y += f.v * dt; f.x -= (6 + f.v * 0.5) * f.d * dt;
    if (f.y > H) { f.y = -2; f.x = rnd.range(0, W); }
    if (f.x < -2) f.x = W + 2;
  }
  S.shake = Math.max(0, S.shake - dt * 2.4); S.flash = Math.max(0, S.flash - dt * 3);
  S.invuln = Math.max(0, S.invuln - dt); S.msgT = Math.max(0, S.msgT - dt);
}
function update(dt) {
  S.frame++;
  const ax = inp ? inp.axis() : { x: 0, y: 0 };
  const heldAct = inp ? (inp.held('fire') || inp.touch.active) : false;
  const tapAct = inp ? (inp.tapped('fire') || inp.touch.tap) : false;
  const tapStart = inp ? (inp.tapped('start') || inp.tapped('fire') || inp.touch.tap) : false;
  if (S.phase === 'start') {
    particles(dt);
    if (tapStart) { S.phase = 'play'; S.msg = 'JAGA API'; S.msgT = 2.2; }
    if (inp) inp.endFrame();
    return;
  }
  if (S.over) {
    particles(dt);
    if (tapStart) { reset(); S.phase = 'play'; }
    if (inp) inp.endFrame();
    return;
  }
  S.t += dt; S.score += dt * (2 + S.wave * 0.4);
  const sp = 44;
  S.px += ax.x * sp * dt; S.py += ax.y * sp * dt;
  S.px = Math.max(DECK.x + 4, Math.min(DECK.x + DECK.w - 4, S.px));
  S.py = Math.max(DECK.y + 6, Math.min(DECK.y + DECK.h - 4, S.py));
  S.moving = ax.x !== 0 || ax.y !== 0;
  if (ax.x) S.face = ax.x > 0 ? 1 : -1;
  S.fire = Math.max(0, S.fire - dt * (0.55 + 0.1 * S.wave));
  S.hunger = Math.max(0, S.hunger - dt * 0.38);
  if (S.fire <= 0) { S.cold += dt; if (S.cold > 1.8) { S.cold = 0; hit(4, 'API MATI'); } } else S.cold = 0;
  if (S.hunger <= 0) { S.starve += dt; if (S.starve > 2.4) { S.starve = 0; hit(3, 'KELAPARAN'); } } else S.starve = 0;
  if (S.leak) {
    S.hull = Math.max(0, S.hull - dt * 1.3);
    if (rnd.next() < dt * 5) S.splash.push({ x: S.leak.x + rnd.range(-3, 3), y: S.leak.y, vx: rnd.range(-6, 6), vy: rnd.range(-26, -8), life: rnd.range(0.3, 0.7) });
    if (S.hull <= 0) { S.over = true; S.phase = 'end'; S.msg = 'LAMBUNG TENGGELAM'; S.msgT = 999; }
  } else {
    S.leakT -= dt;
    if (S.leakT <= 0) { const p = LEAKS[rnd.int(0, LEAKS.length - 1)]; S.leak = { x: p.x, y: p.y }; S.leakT = rnd.range(8, 13); say('LAMBUNG BOCOR', 1.6); }
  }
  S.waveT -= dt;
  if (S.waveT <= 0) { S.wave++; spawnWave(); }
  for (const b of S.bears) {
    if (b.stun > 0) { b.stun -= dt; continue; }
    b.t += dt;
    const dx = S.px - b.x, dy = S.py - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 15) { const bs = (13 + S.wave * 1.6) * dt; b.x += (dx / d) * bs; b.y += (dy / d) * bs; }
    else if (S.invuln <= 0) hit(6, 'DICAKAR BERUANG');
    b.x = Math.max(8, Math.min(W - 8, b.x)); b.y = Math.max(20, Math.min(H - 20, b.y));
  }
  act(dt, heldAct, tapAct);
  particles(dt);
  if (inp) inp.endFrame();
}
const TILT = 0.15;
const tilt = (y) => Math.round((y - DECK.y) * TILT);
function aurora(y, amp, ph, col) {
  for (let x = 0; x < W; x += 4) {
    const yy = y + Math.sin(x * 0.028 + ph) * amp + Math.sin(x * 0.011 + ph * 0.7) * amp * 0.5;
    box(g, x, yy, 4, 6, col);
  }
}
function drawChunk(f) {
  const x = Math.round(f.x + Math.sin(S.t * 0.22 + f.p) * 2), y = f.y;
  box(g, x + 2, y + 3, f.w - 4, f.h - 2, C.ice4);
  box(g, x, y, f.w, f.h - 2, C.ice2);
  box(g, x + 1, y + 1, f.w - 3, f.h - 4, C.ice);
  box(g, x + 2, y + 1, Math.round(f.w * 0.4), 1, '#ffffff');
  box(g, x + Math.round(f.w * 0.4), y + 2, 1, Math.max(2, f.h - 7), C.ice2);
  box(g, x + Math.round(f.w * 0.62), y + f.h - 5, Math.round(f.w * 0.24), 1, C.ice3);
}
function drawSea() {
  box(g, 0, 0, W, H, C.sea1);
  box(g, 0, 0, W, 14, C.night);
  box(g, 0, 12, W, 46, C.night2);
  box(g, 0, 34, W, 26, C.night3);
  for (let i = 0; i < 36; i++) box(g, (i * 71 + 13) % W, ((i * 37) % 42) + 2, 1, 1, i % 4 ? C.star : C.star2);
  aurora(12, 5, S.t * 0.22, C.aur1);
  aurora(18, 4, S.t * 0.30 + 1.7, C.aur2);
  aurora(25, 3, S.t * 0.17 + 2.9, C.aur3);
  for (let x = 0; x < W; x += 4) box(g, x, 44 - Math.round(2 + Math.sin(x * 0.05 + S.t) * 1.5), 4, 3, 'rgba(70,235,170,0.13)');
  box(g, 0, 44, W, 3, '#1d4b5a');
  box(g, 0, 47, W, 26, C.sea1);
  box(g, 0, 94, W, 44, C.sea2);
  box(g, 0, 138, W, 42, '#0b2c3b');
  for (let i = 0; i < 11; i++) {
    const y = 53 + i * 12;
    const off = Math.sin(S.t * 0.8 + i * 1.3) * 10;
    for (let x = -20; x < W; x += 30) box(g, x + off + i * 5, y, 12, 1, C.sea3);
  }
  for (const f of ICE) drawChunk(f);
}
function drawShip() {
  const x0 = DECK.x, y0 = DECK.y, w = DECK.w, h = DECK.h;
  // ice shelf the wreck is wedged into
  for (let y = y0 - 16; y < y0 + h + 16; y += 2) {
    const dx = tilt(y);
    box(g, x0 - 24 + dx, y, w + 48, 2, C.ice3);
    box(g, x0 - 20 + dx, y, w + 40, 1, C.ice);
  }
  // hull drawn as sheared rows: the wreck lists to starboard
  for (let y = y0 - 10; y < y0 + h + 10; y += 2) {
    const dx = tilt(y);
    box(g, x0 - 11 + dx, y, w + 22, 2, C.hull);
    box(g, x0 - 8 + dx, y, w + 16, 2, C.hull2);
  }
  for (let y = y0; y < y0 + h; y += 2) {
    const dx = tilt(y);
    for (let px = 0; px < w; px += 8) box(g, x0 + px + dx, y, 7, 2, ((px / 8) | 0) % 2 ? C.deck : C.deck2);
  }
  for (let px = 2; px < w; px += 16) {
    box(g, x0 + px + tilt(y0 - 8), y0 - 9, 2, 6, C.hull3);
    box(g, x0 + px + tilt(y0 + h + 4), y0 + h + 4, 2, 5, C.hull3);
  }
  box(g, x0 - 1 + tilt(y0), y0, w + 2, 2, C.hull3);
  box(g, x0 - 1 + tilt(y0 + h - 2), y0 + h - 2, w + 2, 2, C.hull3);
  // torn bow: planks ripped open, black water inside the hull
  for (let y = y0 + 2; y < y0 + 24; y += 2) {
    const dx = tilt(y);
    box(g, x0 - 7 + dx, y, 24, 2, C.sea2);
    box(g, x0 - 4 + dx, y, 18, 2, C.sea1);
  }
  for (let y = y0 + 32; y < y0 + 48; y += 2) box(g, x0 + 76 + tilt(y), y, 18, 2, C.sea1);
  // splintered planks sticking out of the break
  box(g, x0 - 7 + tilt(y0 + 2), y0 + 2, 11, 2, C.deck);
  box(g, x0 + 1 + tilt(y0 + 20), y0 + 20, 9, 2, C.hull3);
  box(g, x0 + 72 + tilt(y0 + 34), y0 + 34, 9, 2, C.deck);
}
function drawLeak() {
  if (!S.leak) return;
  const lx = S.leak.x + tilt(S.leak.y), ly = S.leak.y;
  const pulse = 1 + Math.sin(S.t * 6) * 0.3;
  disc(g, lx, ly, 6 * pulse, 'rgba(120,200,225,0.10)');
  ring(g, lx, ly, 5 * pulse, 'rgba(150,215,235,0.55)');
  box(g, lx - 2, ly - 1, 5, 3, C.sea2);
  box(g, lx - 1, ly, 3, 1, '#9fd8e8');
}
function drawFire() {
  const fx = FIREP.x + tilt(FIREP.y), fy = FIREP.y;
  const lvl = Math.min(1, S.fire / 40);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    box(g, Math.round(fx + Math.cos(a) * 9) - 1, Math.round(fy + 5 + Math.sin(a) * 4) - 1, 3, 2, '#4b4b54');
  }
  box(g, fx - 8, fy + 3, 16, 2, C.hull2);
  box(g, fx - 6, fy + 1, 12, 2, C.hull);
  if (S.fire > 0) {
    const fl = Math.sin(S.t * 9) * 0.5 + Math.sin(S.t * 23) * 0.3;
    const h = Math.round(5 + lvl * 9 + fl * 2);
    disc(g, fx, fy, 19, 'rgba(255,150,70,0.07)');
    disc(g, fx, fy, 10, 'rgba(255,170,90,0.12)');
    box(g, fx - 3, fy - h, 6, h + 3, C.flame2);
    box(g, fx - 2, fy - Math.round(h * 0.65), 4, Math.round(h * 0.65) + 2, C.flame1);
    box(g, fx - 1, fy - Math.round(h * 0.35), 2, Math.round(h * 0.35) + 2, '#fff6dc');
    box(g, fx - 5, fy - Math.round(h * 0.55), 1, 3, C.flame3);
    box(g, fx + 4, fy - Math.round(h * 0.45), 1, 3, C.flame3);
  } else {
    box(g, fx - 3, fy + 1, 6, 2, '#2a2a30');
    box(g, fx - 1, fy - 5, 3, 6, 'rgba(130,140,150,0.30)');
  }
}
function drawBears() {
  for (const b of S.bears) {
    const x = Math.round(b.x), y = Math.max(52, Math.round(b.y));
    const dir = b.x > S.px ? -1 : 1;
    const st = Math.round(Math.sin(b.t * 7));
    const hx = x + dir * 8, hy = y - 6;
    const glow = (0.30 + 0.22 * Math.sin(b.t * 5 + b.x)).toFixed(2);
    box(g, x - 9, y + 7, 18, 2, 'rgba(6,18,28,0.32)');
    // rounded paws
    disc(g, x - 5, y + 6 + st, 2, C.bear2);
    disc(g, x + 3, y + 6 - st, 2, C.bear2);
    // barrel body, haunch, shoulder highlight
    disc(g, x, y, 7, C.bear);
    disc(g, x - dir * 4, y + 1, 5, C.bear);
    disc(g, x - dir * 2, y - 2, 3, '#ffffff');
    // head
    disc(g, hx, hy, 5, C.bear);
    // round ears
    disc(g, hx - 2, hy - 5, 2, C.bear);
    disc(g, hx + 2, hy - 5, 2, C.bear);
    box(g, hx - 2, hy - 5, 1, 1, C.bear2);
    box(g, hx + 2, hy - 5, 1, 1, C.bear2);
    // muzzle with nose and mouth
    disc(g, hx + dir * 3, hy + 2, 3, C.bear);
    box(g, hx + dir * 4, hy + 2, 2, 1, '#ffffff');
    box(g, hx + dir * 5, hy + 1, 1, 1, C.bearInk);
    box(g, hx + dir * 4, hy + 4, 2, 1, C.bearInk);
    // glowing red eyes
    disc(g, hx + dir * 2, hy - 1, 2, 'rgba(255,60,40,' + glow + ')');
    box(g, hx + dir * 2, hy - 1, 1, 1, '#ff3b2f');
    box(g, hx + dir * 2, hy - 2, 1, 1, '#ffd6cc');
    // tail and claw mark
    box(g, x - dir * 10, y - 2, 2, 3, C.bear2);
    if (b.hp < 2) box(g, hx + dir * 4, hy + 4, 1, 2, C.bad);
  }
}
function drawPlayer() {
  if (S.invuln > 0 && Math.floor(S.t * 18) % 2 === 0) return;
  const bob = S.moving ? Math.round(Math.sin(S.t * 14)) : 0;
  const x = Math.round(S.px + tilt(S.py)), y = Math.round(S.py + bob);
  const tx = x + S.face * 7, ty = y - 9;
  disc(g, tx, ty, 14, 'rgba(255,175,95,0.12)');
  disc(g, tx, ty, 7, 'rgba(255,190,110,0.20)');
  box(g, tx - 1, ty, 2, 8, '#6d4a2a');
  box(g, tx - 1, ty - 4, 2, 5, C.flame2);
  box(g, tx, ty - 6, 1, 3, C.flame1);
  box(g, x - 3, y - 7, 7, 8, S.fishing ? '#3f7182' : '#3d4f6b');
  box(g, x - 3, y - 8, 7, 2, '#2f3f57');
  box(g, x - 3, y + 1, 7, 2, '#28324a');
  box(g, x + S.face * 4, y - 6, 2, 3, '#e2b78c');
  box(g, x - 2, y - 10, 5, 4, '#e2b78c');
  box(g, x - 3, y - 12, 7, 3, '#a8443a');
  box(g, x - 2, y - 10, 5, 1, '#c9564a');
  box(g, x + (S.face > 0 ? 0 : -2), y - 9, 1, 1, C.ink);
  if (S.fishing) box(g, x + S.face * 8, y - 2, S.face > 0 ? 12 : -12, 1, '#d6dee2');
}
function drawParticles() {
  for (const p of S.flakes) {
    const px = Math.round(p.x), py = Math.round(p.y);
    box(g, px, py, 1, 1, 'rgba(232,246,255,0.60)');
    if (p.s) box(g, px + 1, py + 1, 1, 1, 'rgba(200,225,240,0.35)');
  }
  for (const p of S.embers) {
    const c = p.life > 0.7 ? C.flame1 : p.life > 0.35 ? C.flame2 : C.flame3;
    const s = p.life > 0.6 ? 2 : 1;
    box(g, Math.round(p.x), Math.round(p.y), s, s, c);
  }
  for (const p of S.splash) box(g, Math.round(p.x), Math.round(p.y), 1, 2, '#9fd8e8');
}
function bar(x, y, w, v, col) {
  box(g, x, y, w, 3, 'rgba(255,255,255,0.10)');
  box(g, x, y, Math.round(w * Math.max(0, Math.min(1, v))), 3, col);
}
function drawHUD() {
  const lowFire = S.fire < 10;
  box(g, 0, 0, W, 30, 'rgba(6,8,12,0.66)');
  box(g, 0, 30, W, 1, 'rgba(240,178,107,0.30)');
  // row 1: stock, fire, hull, patches
  text(g, 'KAYU ' + S.wood, 6, 4, { size: 7, color: C.ember });
  text(g, 'API ' + Math.ceil(S.fire), 54, 4, { size: 7, color: lowFire ? C.bad : C.ember });
  text(g, 'LAMBUNG ' + Math.ceil(S.hull), 104, 4, { size: 7, color: S.hull < 35 ? C.bad : C.paper });
  text(g, 'TAMBAL ' + S.patched, 160, 4, { size: 7, color: C.paper });
  bar(g, 6, 13, 40, S.fire / 60, lowFire ? C.bad : C.flame2);
  bar(g, 54, 13, 90, S.hull / 100, S.hull < 35 ? C.bad : C.good);
  bar(g, 152, 13, 58, S.hunger / 100, S.hunger < 20 ? C.bad : C.ice);
  // row 2: progress
  text(g, 'GEL ' + S.wave, 6, 20, { size: 7, color: C.paper });
  text(g, 'SKOR ' + Math.floor(S.score), 54, 20, { size: 7, color: C.good });
  text(g, 'IKAN ' + Math.round((S.fish / 2.6) * 100) + '%', 152, 20, { size: 7, color: C.dim });
}
function drawOverlay() {
  if (S.phase === 'start') {
    box(g, 0, 0, W, H, 'rgba(6,8,12,0.74)');
    box(g, 84, 38, 152, 74, 'rgba(10,14,22,0.85)');
    frameBox(g, 84, 38, 152, 74, 'rgba(240,178,107,0.55)');
    text(g, 'EMBER HULL', W / 2, 48, { size: 19, align: 'center', color: C.ember });
    text(g, 'KAPAL PECAH DI LAUT ES', W / 2, 74, { size: 7, align: 'center', color: C.dim });
    text(g, 'JAGA API · TAMBAL LAMBUNG', W / 2, 86, { size: 7, align: 'center', color: C.paper });
    text(g, 'MANCING IKAN · USIR BERUANG', W / 2, 96, { size: 7, align: 'center', color: C.paper });
    text(g, 'SELAMATKAN KAPAL', W / 2, 103, { size: 7, align: 'center', color: C.ember });
    frameBox(g, 104, 122, 112, 15, C.ember);
    text(g, 'SPASI / SENTUH', W / 2, 126, { size: 7, align: 'center', color: C.ember });
    text(g, 'WASD ATAU PANAH UNTUK JALAN', W / 2, 148, { size: 6, align: 'center', color: C.dim });
  }
  if (S.phase === 'end') {
    box(g, 0, 0, W, H, 'rgba(10,4,6,0.78)');
    box(g, 52, 40, 216, 86, 'rgba(14,8,10,0.9)');
    frameBox(g, 52, 40, 216, 86, 'rgba(224,85,69,0.6)');
    text(g, 'LAMBUNG TENGGELAM', W / 2, 52, { size: 14, align: 'center', color: C.bad });
    text(g, 'SKOR ' + Math.floor(S.score), W / 2, 76, { size: 13, align: 'center', color: C.paper });
    text(g, 'IKAN ' + S.caught + '  TAMBAL ' + S.patched + '  BERUANG ' + S.killed, W / 2, 98, { size: 6, align: 'center', color: C.dim });
    text(g, 'SPASI UNTUK COBA LAGI', W / 2, 114, { size: 7, align: 'center', color: C.ember });
  }
}
function drawMsg() {
  if (S.msgT <= 0 || S.phase === 'end') return;
  const a = Math.min(1, S.msgT * 2);
  box(g, 0, 150, W, 13, 'rgba(6,8,12,' + (0.5 * a).toFixed(2) + ')');
  text(g, S.msg, W / 2, 153, { size: 7, align: 'center', color: C.ember });
}
function render() {
  g.save();
  if (S.shake > 0.01) g.translate(Math.round(Math.sin(S.t * 70) * 3 * S.shake), Math.round(Math.cos(S.t * 91) * 2 * S.shake));
  drawSea(); drawShip(); drawLeak(); drawFire(); drawBears(); drawPlayer(); drawParticles();
  g.restore();
  if (S.flash > 0) {
    g.fillStyle = 'rgba(224,85,69,' + (S.flash * 0.32).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
  }
  drawHUD(); drawMsg(); drawOverlay();
}
function snapshot() {
  return {
    score: Math.floor(S.score), over: S.over, frame: S.frame, phase: S.phase,
    wood: S.wood, fire: Math.round(S.fire * 10) / 10, hull: Math.round(S.hull * 10) / 10,
    wave: S.wave, hunger: Math.round(S.hunger * 10) / 10,
    bears: S.bears.length, leak: !!S.leak, px: Math.round(S.px), py: Math.round(S.py),
    fish: S.caught, patched: S.patched, killed: S.killed,
  };
}
function step(n = 1) {
  for (let i = 0; i < n; i++) update(STEP);
  render();
  return snapshot();
}
reset();
inp = createInput(canvas);
render();
window.__game = {
  get score() { return Math.floor(S.score); },
  get over() { return S.over; },
  get frame() { return S.frame; },
  step,
  reset(opts) {
    reset();
    if (opts && (opts.phase === 'play' || opts.phase === 'start')) S.phase = opts.phase;
    render();
    return snapshot();
  },
  snapshot,
};
if (SHOT === 'play') {
  S.phase = 'play';
  for (let i = 0; i < 60 * 22; i++) update(STEP);
  render();
} else if (SHOT === 'end') {
  S.phase = 'play';
  for (let i = 0; i < 60 * 50 && !S.over; i++) update(STEP);
  if (!S.over) hit(999);
  S.phase = 'end';
  render();
} else if (SHOT === 'start') {
  S.phase = 'start';
  render();
} else {
  createLoop({ update, render }).start();
}
