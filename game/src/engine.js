// Ember Hull — engine: seeded RNG, fixed 1/60 timestep, keyboard+touch input, pixel draw helpers.
export const STEP = 1 / 60;
export const W = 320;
export const H = 180;
// ---- seeded PRNG (mulberry32) ----
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function rngKit(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    sign: () => (next() < 0.5 ? -1 : 1),
  };
}
// ---- fixed timestep loop ----
export function createLoop({ update, render, step = STEP, maxFrame = 0.25 }) {
  let acc = 0, last = 0, raf = 0, running = false, time = 0;
  const frame = (now) => {
    if (!running) return;
    acc += Math.min((now - last) / 1000, maxFrame); last = now;
    let guard = 240;
    while (acc >= step && guard-- > 0) { update(step, time); time += step; acc -= step; }
    render(acc / step);
    raf = requestAnimationFrame(frame);
  };
  return {
    get time() { return time; },
    get running() { return running; },
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
// ---- keyboard + touch input ----
export function createInput(canvas) {
  const down = new Set(), hit = new Set(), up = new Set();
  const touch = { active: false, tap: false, x: W / 2, y: H / 2, ox: 0, oy: 0, dx: 0, dy: 0 };
  const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  const KEYS = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'], fire: ['Space', 'KeyJ'], start: ['Enter', 'Escape', 'KeyP'],
  };
  const onKey = (e, pressed) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (pressed) { if (!down.has(e.code)) hit.add(e.code); down.add(e.code); }
    else if (down.delete(e.code)) up.add(e.code);
  };
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => { down.clear(); touch.active = false; });
  const pos = (ev) => {
    const r = canvas.getBoundingClientRect();
    const t = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
    return { x: ((t.clientX - r.left) / r.width) * W, y: ((t.clientY - r.top) / r.height) * H };
  };
  const begin = (ev) => {
    ev.preventDefault();
    const p = pos(ev);
    touch.active = true; touch.tap = true; touch.x = touch.ox = p.x; touch.y = touch.oy = p.y; touch.dx = touch.dy = 0;
  };
  const move = (ev) => {
    if (!touch.active) return;
    ev.preventDefault();
    const p = pos(ev); touch.x = p.x; touch.y = p.y; touch.dx = p.x - touch.ox; touch.dy = p.y - touch.oy;
  };
  const end = (ev) => { if (!touch.active) return; ev.preventDefault(); touch.active = false; touch.dx = touch.dy = 0; };
  const opts = { passive: false };
  for (const [n, fn] of [['touchstart', begin], ['touchmove', move], ['touchend', end], ['touchcancel', end]]) canvas.addEventListener(n, fn, opts);
  const held = (name) => KEYS[name].some((k) => down.has(k));
  return {
    touch,
    isDown: (code) => down.has(code),
    isReleased: (code) => up.has(code),
    pressed: (code) => hit.has(code),
    held,
    tapped: (name) => KEYS[name].some((k) => hit.has(k)),
    axis() {
      let x = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
      let y = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
      if (touch.active) {
        if (Math.abs(touch.dx) > 8) x = Math.sign(touch.dx);
        if (Math.abs(touch.dy) > 8) y = Math.sign(touch.dy);
      }
      return { x, y };
    },
    endFrame() { hit.clear(); up.clear(); touch.tap = false; },
  };
}
// ---- pixel draw helpers (integer aligned, no smoothing) ----
export const box = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color; ctx.fillRect(x | 0, y | 0, Math.round(w), Math.round(h));
};
export const frameBox = (ctx, x, y, w, h, color, lw = 1) => {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.strokeRect((x | 0) + 0.5, (y | 0) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
};
export const disc = (ctx, cx, cy, r, color) => {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, Math.max(r, 0), 0, Math.PI * 2); ctx.fill();
};
export const ring = (ctx, cx, cy, r, color, lw = 1) => {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
  ctx.arc(cx, cy, Math.max(r, 0), 0, Math.PI * 2); ctx.stroke();
};
export const text = (ctx, str, x, y, { color = '#ffffff', size = 8, align = 'left', baseline = 'top' } = {}) => {
  ctx.fillStyle = color; ctx.font = `${size}px ui-monospace, "Courier New", monospace`;
  ctx.textAlign = align; ctx.textBaseline = baseline; ctx.fillText(String(str), x | 0, y | 0);
};
