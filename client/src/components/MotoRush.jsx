import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TICK, LEVELS, ROW, FIRST_ROW, START_LIVES, createSim, step, summary, jumpHeight, isLow } from '../../../shared/motoSim.js';

// ORQIVANA MOTO RUSH (bêta) — course d'obstacles en vue arrière, 3 voies.
// Glisser (ou toucher) à gauche / à droite pour changer de voie, vers le haut (ou toucher au centre) pour sauter.
const VW = 540, VH = 960, HORIZON = 300, BIKE_Y = 800, LANE_W = 150, NEAR = 5, K = 22, FAR = 170;
const S0 = 1 / (1 + NEAR / K);
const scaleAt = (d) => (1 / (1 + (d + NEAR) / K)) / S0;
const yAt = (d) => HORIZON + (BIKE_Y - HORIZON) * scaleAt(d);
const SAVE_KEY = 'orq_moto_v1';
const loadSave = () => { try { return { unlocked: 1, best: {}, ...(JSON.parse(localStorage.getItem(SAVE_KEY)) || {}) }; } catch { return { unlocked: 1, best: {} }; } };
const writeSave = (s) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignoré */ } };
const newSeed = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return (Date.now() ^ 0x5bd1e995) >>> 0; } };

// Images peintes (si elles sont chargées) ; sinon le dessin vectoriel de secours est utilisé.
const ART = {};
function art(n) {
  let a = ART[n]; if (!a) { a = new Image(); a.decoding = 'async'; a.src = `/assets/moto/${n}.webp`; ART[n] = a; }
  return a.complete && a.naturalWidth ? a : null;
}
const ART_NAMES = ['bike-c', 'bike-a', 'bike-b', 'truck', 'barrier', 'cone', 'oil', 'coin', 'bg-day', 'bg-sunset', 'bg-night', 'logo'];
const BG_FOR = ['bg-day', 'bg-day', 'bg-sunset', 'bg-sunset', 'bg-night'];
function sprite(ctx, img, x, base, w) { const h = w * img.naturalHeight / img.naturalWidth; ctx.drawImage(img, x - w / 2, base - h, w, h); return h; }

let bgCache = null;
function skyBackground() {
  if (bgCache) return bgCache;
  const c = document.createElement('canvas'); c.width = VW; c.height = HORIZON + 40; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, HORIZON); g.addColorStop(0, '#3b2a7a'); g.addColorStop(0.45, '#d8527a'); g.addColorStop(0.8, '#ff9a3c'); g.addColorStop(1, '#ffd36a');
  x.fillStyle = g; x.fillRect(0, 0, VW, HORIZON + 40);
  x.fillStyle = 'rgba(255, 245, 200, .95)'; x.beginPath(); x.arc(VW * 0.62, HORIZON - 30, 46, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255, 220, 120, .35)'; x.beginPath(); x.arc(VW * 0.62, HORIZON - 30, 80, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#2b6aa0'; x.fillRect(0, HORIZON - 26, VW, 30);                     // mer
  x.fillStyle = 'rgba(255, 220, 130, .5)'; for (let i = 0; i < 9; i++) x.fillRect(VW * 0.62 - 70 + i * 16, HORIZON - 22 + (i % 3) * 7, 10, 2);
  x.fillStyle = '#1a2f55'; x.beginPath(); x.moveTo(0, HORIZON + 2); x.quadraticCurveTo(120, HORIZON - 70, 250, HORIZON + 2); x.lineTo(0, HORIZON + 2); x.fill(); // colline gauche
  x.beginPath(); x.moveTo(VW, HORIZON + 2); x.quadraticCurveTo(VW - 110, HORIZON - 55, VW - 230, HORIZON + 2); x.fill();
  x.fillStyle = '#10233f'; for (let k = 0; k < 7; k++) { const px = 20 + k * 38 + (k % 2) * 8; x.fillRect(px, HORIZON - 52 - (k % 3) * 8, 4, 54); x.beginPath(); x.ellipse(px + 2, HORIZON - 54 - (k % 3) * 8, 17, 6, 0, 0, Math.PI * 2); x.fill(); } // palmiers
  return (bgCache = c);
}

function quad(ctx, x1, y1, x2, y2, w1, w2, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1); ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2); ctx.closePath(); ctx.fill();
}

function drawSky(ctx, level) {
  const im = art(BG_FOR[level - 1] || 'bg-day');
  if (!im) { ctx.drawImage(skyBackground(), 0, 0); return; }
  const sh = im.naturalHeight * 0.49, sw = sh * (VW / (HORIZON + 4)), sx = Math.max(0, Math.min(im.naturalWidth - sw, im.naturalWidth * 0.2));
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, sx, 0, sw, sh, 0, 0, VW, HORIZON + 4);
}

// couleurs selon l'heure du niveau : herbe (2 bandes), brume à l'horizon
const GROUND = [['#2a8a62', '#237a56', '#bfe4ff'], ['#2a8a62', '#237a56', '#bfe4ff'], ['#2b6f55', '#245f4a', '#ffb070'], ['#2b6f55', '#245f4a', '#ffb070'], ['#143d45', '#10323a', '#3a4c92']];

function drawRoad(ctx, z, level) {
  const cx = VW / 2; drawSky(ctx, level);
  const gc = GROUND[level - 1] || GROUND[0];
  ctx.fillStyle = gc[0]; ctx.fillRect(0, HORIZON + 4, VW, VH);
  { const yf = yAt(FAR), yh = yAt(4000), rf = scaleAt(FAR), rh = scaleAt(4000); // fin de route jusqu'à l'horizon
    ctx.fillStyle = gc[1]; ctx.fillRect(0, yh, VW, yf - yh + 1); quad(ctx, cx, yf, cx, yh, LANE_W * 1.62 * rf, LANE_W * 1.62 * rh, '#d6d6de'); quad(ctx, cx, yf, cx, yh, LANE_W * 1.5 * rf, LANE_W * 1.5 * rh, '#434653'); }
  const N = 34; let dPrev = -6;
  for (let k = 1; k <= N; k++) {
    const d = -6 + (FAR + 6) * (k / N) * (k / N), y1 = yAt(dPrev), y2 = yAt(d), r1 = scaleAt(dPrev), r2 = scaleAt(d);
    const band = Math.floor((z + dPrev) / 9) & 1;
    ctx.fillStyle = band ? gc[1] : gc[0]; ctx.fillRect(0, y2, VW, y1 - y2 + 1);                        // bas-côtés
    quad(ctx, cx, y1, cx, y2, LANE_W * 1.62 * r1, LANE_W * 1.62 * r2, band ? '#e8e8ee' : '#d83a3a');         // bordure
    quad(ctx, cx, y1, cx, y2, LANE_W * 1.5 * r1, LANE_W * 1.5 * r2, band ? '#4a4d5a' : '#434653');           // asphalte
    if ((Math.floor((z + dPrev) / 6) & 1) === 0) for (const lx of [-0.5, 0.5]) {
      quad(ctx, cx + lx * LANE_W * r1, y1, cx + lx * LANE_W * r2, y2, 3 * r1 + 0.5, 3 * r2 + 0.5, '#f4f4f4');
    }
    dPrev = d;
  }
  const hz = ctx.createLinearGradient(0, HORIZON - 36, 0, HORIZON + 70); hz.addColorStop(0, 'rgba(0,0,0,0)');
  hz.addColorStop(0.4, gc[2] + 'aa'); hz.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, HORIZON - 36, VW, 106);
}

// moto vue de dos (dessin vectoriel simple)
function drawBike(ctx, x, y, lean, blink) {
  const im = art(lean > 0.1 ? 'bike-b' : lean < -0.1 ? 'bike-a' : 'bike-c');
  if (im) {
    ctx.save(); if (blink) ctx.globalAlpha = 0.45;
    const base = y + 60; ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, base - 4 + (BIKE_Y - 52 - y) * 0.0, 52, 11, 0, 0, Math.PI * 2); ctx.fill();
    sprite(ctx, im, x, base, im === art('bike-c') ? 104 : 128); ctx.restore(); return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean); if (blink) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 52, 46, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16181f'; ctx.beginPath(); ctx.ellipse(0, 34, 19, 34, 0, 0, Math.PI * 2); ctx.fill();            // roue arrière
  ctx.fillStyle = '#2a2d38'; ctx.beginPath(); ctx.ellipse(0, 34, 9, 30, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, '#0d4fb0'); g.addColorStop(0.5, '#3aa0ff'); g.addColorStop(1, '#0d4fb0');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-24, 12); ctx.quadraticCurveTo(-30, -18, 0, -26); ctx.quadraticCurveTo(30, -18, 24, 12); ctx.quadraticCurveTo(0, 26, -24, 12); ctx.fill(); // carénage
  ctx.fillStyle = '#ff3b3b'; ctx.fillRect(-14, 14, 28, 6);                                                              // feu arrière
  ctx.fillStyle = '#c9ccd6'; ctx.fillRect(-34, 22, 7, 30); ctx.fillRect(27, 22, 7, 30);                                // échappements
  ctx.fillStyle = '#1c4bd6'; ctx.beginPath(); ctx.moveTo(-26, -6); ctx.quadraticCurveTo(0, -58, 26, -6); ctx.lineTo(18, 14); ctx.lineTo(-18, 14); ctx.closePath(); ctx.fill(); // pilote : veste
  ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(0, -10); ctx.lineTo(8, -20); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill();   // emblème
  ctx.fillStyle = '#1c4bd6'; ctx.fillRect(-40, -22, 16, 8); ctx.fillRect(24, -22, 16, 8);                              // bras / guidon
  ctx.fillStyle = '#e9eef7'; ctx.beginPath(); ctx.arc(0, -48, 17, 0, Math.PI * 2); ctx.fill();                        // casque
  ctx.fillStyle = '#3aa0ff'; ctx.beginPath(); ctx.arc(0, -50, 17, Math.PI * 1.15, Math.PI * 1.85); ctx.fill();
  ctx.restore();
}

function drawThing(ctx, type, x, y, r, t) {
  const w = LANE_W * r;
  const im = art(type);
  if (im) {
    if (type === 'coin') { const sx = Math.max(0.35, Math.abs(Math.cos(t * 5 + x * 0.02))), cw = w * 0.42; ctx.drawImage(im, x - (cw * sx) / 2, y - w * 0.28 - cw / 2, cw * sx, cw); return; }
    const W = { truck: 0.92, barrier: 0.92, cone: 0.4, oil: 1.0 }[type]; sprite(ctx, im, x, y, w * W); return;
  }
  if (type === 'coin') {
    const rr = w * 0.2, sx = Math.max(0.3, Math.abs(Math.cos(t * 6 + x)));
    ctx.fillStyle = '#ffc425'; ctx.beginPath(); ctx.ellipse(x, y - w * 0.3, rr * sx, rr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.ellipse(x, y - w * 0.3, rr * sx * 0.55, rr * 0.55, 0, 0, Math.PI * 2); ctx.fill(); return;
  }
  if (type === 'oil') { ctx.fillStyle = 'rgba(10,10,20,.85)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, w * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(120,160,255,.35)'; ctx.beginPath(); ctx.ellipse(x - w * 0.1, y - w * 0.02, w * 0.14, w * 0.04, 0, 0, Math.PI * 2); ctx.fill(); return; }
  if (type === 'cone') { ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(x - w * 0.2, y); ctx.lineTo(x + w * 0.2, y); ctx.lineTo(x, y - w * 0.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x - w * 0.11, y - w * 0.26, w * 0.22, w * 0.07); return; }
  if (type === 'barrier') {
    const bw = w * 0.84, bh = w * 0.34, left = x - bw / 2, top = y - bh;
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(left, top, bw, bh);
    ctx.fillStyle = '#e23b3b'; for (let i = 0; i < 6; i += 2) ctx.fillRect(left + (bw / 6) * i, top, bw / 6, bh);
    ctx.fillStyle = '#ffb21a'; ctx.fillRect(left, top - bh * 0.18, bw * 0.12, bh * 0.18); ctx.fillRect(left + bw * 0.88, top - bh * 0.18, bw * 0.12, bh * 0.18); return;
  }
  if (type === 'truck') {
    const tw = w * 0.88, th = w * 1.05, left = x - tw / 2;
    ctx.fillStyle = '#d9dde8'; ctx.fillRect(left, y - th, tw, th * 0.78);
    ctx.fillStyle = '#8f96aa'; ctx.fillRect(left, y - th, tw, th * 0.1);
    ctx.fillStyle = '#272a35'; ctx.fillRect(left + tw * 0.06, y - th * 0.22, tw * 0.88, th * 0.22);
    ctx.fillStyle = '#ff3b3b'; ctx.fillRect(left + tw * 0.04, y - th * 0.3, tw * 0.14, th * 0.08); ctx.fillRect(left + tw * 0.82, y - th * 0.3, tw * 0.14, th * 0.08);
    ctx.fillStyle = '#16181f'; ctx.fillRect(left - tw * 0.03, y - th * 0.12, tw * 0.14, th * 0.12); ctx.fillRect(left + tw * 0.89, y - th * 0.12, tw * 0.14, th * 0.12);
  }
}

function drawHud(ctx, sim, s, t) {
  const f = Math.min(1, sim.z / sim.cfg.goal);
  ctx.fillStyle = 'rgba(6,22,38,.7)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(16, 14, VW - 32, 56, 16) : ctx.rect(16, 14, VW - 32, 56); ctx.fill();
  ctx.font = '900 22px system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (let i = 0; i < START_LIVES; i++) { ctx.globalAlpha = i < sim.lives ? 1 : 0.25; ctx.fillStyle = '#ff4d6a'; ctx.fillText('♥', 28 + i * 26, 42); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd24a'; ctx.fillText(`🪙 ${sim.coins}`, 118, 42);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(`${Math.round(sim.speed * 3.6)} km/h`, VW - 28, 42);
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(24, 78, VW - 48, 10);
  ctx.fillStyle = '#ffd24a'; ctx.fillRect(24, 78, (VW - 48) * f, 10);
  ctx.textAlign = 'center'; ctx.font = '18px system-ui'; ctx.fillText('🏍', 24 + (VW - 48) * f, 83); ctx.textAlign = 'right'; ctx.fillText('🏁', VW - 20, 83);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (s.hitFlash > 0) { ctx.fillStyle = `rgba(255,40,40,${Math.min(0.4, s.hitFlash)})`; ctx.fillRect(0, 0, VW, VH); }
}

export default function MotoRush({ onExit }) {
  const canvasRef = useRef(null);
  const g = useRef({ queue: [], inputs: [], sim: null, last: 0, acc: 0 });
  const [screen, setScreen] = useState('menu'); // menu | count | playing | paused | result
  const [level, setLevel] = useState(1);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState(null);
  const [save, setSave] = useState(loadSave);
  useEffect(() => { ART_NAMES.forEach(art); }, []);

  const start = useCallback((lv) => {
    const s = g.current;
    s.sim = createSim({ seed: newSeed(), level: lv }); s.queue = []; s.inputs = []; s.acc = 0; s.last = 0; s.hitFlash = 0; s.done = false;
    setLevel(lv); setResult(null); setCount(3); setScreen('count');
  }, []);

  useEffect(() => { // compte à rebours 3-2-1
    if (screen !== 'count') return undefined;
    let n = 3; setCount(3);
    const id = setInterval(() => { n -= 1; if (n <= 0) { clearInterval(id); setScreen('playing'); } else setCount(n); }, 700);
    return () => clearInterval(id);
  }, [screen]);

  const act = useCallback((a) => { const s = g.current; if (s.sim && !s.paused) s.queue.push(a); }, []);

  useEffect(() => {
    const onKey = (e) => {
      const m = { ArrowLeft: 'L', a: 'L', q: 'L', ArrowRight: 'R', d: 'R', ArrowUp: 'J', w: 'J', z: 'J', ' ': 'J' }[e.key];
      if (m) { e.preventDefault(); act(m); }
      if (e.key === 'Escape') setScreen((sc) => (sc === 'playing' ? 'paused' : sc === 'paused' ? 'playing' : sc));
    };
    const onHide = () => setScreen((sc) => (sc === 'playing' ? 'paused' : sc));
    window.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); };
  }, [act]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return undefined;
    const ctx = canvas.getContext('2d'); const s = g.current;
    s.paused = screen !== 'playing';
    let raf = 0, t0 = performance.now(), fr = 0;
    const lines = Array.from({ length: 14 }, (_, i) => i);

    const frame = (ts) => {
      const sim = s.sim;
      if (fr % 30 === 0) { const res = Math.min(1.25, Math.max(0.7, ((canvas.clientWidth || VW) * (window.devicePixelRatio || 1)) / VW)); const pw = Math.round(VW * res); if (canvas.width !== pw) { canvas.width = pw; canvas.height = Math.round(VH * res); } }
      fr += 1; ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
      const t = (ts - t0) / 1000;
      if (sim) {
        if (screen === 'playing' && sim.status === 'playing') {
          const dt = Math.min(0.1, (ts - (s.last || ts)) / 1000); s.last = ts; s.acc += dt; let n = 0;
          while (s.acc >= TICK && n < 6 && sim.status === 'playing') {
            const q = s.queue; s.queue = [];
            for (const a of q) s.inputs.push({ t: sim.tick, a });
            step(sim, q); s.acc -= TICK; n += 1;
            for (const ev of sim.events) if (ev.type === 'hit') { s.hitFlash = 0.5; try { navigator.vibrate?.(30); } catch { /* facultatif */ } }
            sim.events.length = 0;
          }
          if (n === 6) s.acc = 0;
          s.hitFlash = Math.max(0, (s.hitFlash || 0) - dt);
        } else s.last = ts;
        drawRoad(ctx, sim.z, level);
        // objets : du plus loin au plus proche
        const first = Math.max(0, Math.floor((sim.z - 8) / ROW) - FIRST_ROW), cx = VW / 2;
        let last = first; while (last < sim.rows.length && sim.rows[last].z - sim.z < FAR) last += 1;
        for (let n = Math.min(last, sim.rows.length) - 1; n >= first; n--) {
          const row = sim.rows[n], d = row.z - sim.z; if (d < -6) continue;
          const r = scaleAt(d), y = yAt(d);
          for (let k = 0; k < 3; k++) {
            const x = cx + (k - 1) * LANE_W * r;
            if (row.cells[k]) drawThing(ctx, row.cells[k], x, y, r, t);
            else if (row.coins[k] && !sim.used.has(n * 3 + k)) drawThing(ctx, 'coin', x, y, r, t);
          }
        }
        // lignes de vitesse (légères)
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.beginPath();
        const sp = Math.min(1, sim.speed / 40);
        for (const i of lines) { const a = (i / lines.length) * 2 - 1, off = ((t * 1.6 + i * 0.37) % 1); const x0 = cx + a * 60, y0 = HORIZON + 12; ctx.moveTo(x0 + a * 280 * off, y0 + 520 * off * off); ctx.lineTo(x0 + a * 280 * (off + 0.12 * sp), y0 + 520 * (off + 0.12 * sp) ** 2); }
        ctx.stroke();
        const h = sim.jump >= 0 ? jumpHeight(sim.jump) : 0;
        drawBike(ctx, cx + sim.x * LANE_W, BIKE_Y - 52 - h * 70, (sim.lane - sim.x) * 0.22, sim.invul > 0 && Math.floor(sim.invul / 5) % 2 === 0);
        drawHud(ctx, sim, s, t);
        if (screen === 'count') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, VW, VH); }
        if (sim.status !== 'playing' && !s.done) {
          s.done = true; const r = summary(sim);
          setResult(r); setScreen('result');
          setSave((old) => {
            const best = { ...old.best }; const b = best[level] || { dist: 0, stars: 0 };
            best[level] = { dist: Math.max(b.dist, r.distance), stars: Math.max(b.stars, r.stars) };
            const unlocked = r.won ? Math.max(old.unlocked, Math.min(LEVELS.length, level + 1)) : old.unlocked;
            const ns = { unlocked, best }; writeSave(ns); return ns;
          });
        }
      } else { ctx.drawImage(skyBackground(), 0, 0); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [screen, level]);

  // gestes : glisser gauche/droite = voie, glisser vers le haut = saut ; toucher = tiers gauche / centre / droite
  const ptr = useRef(null);
  const onDown = (e) => { const r = e.currentTarget.getBoundingClientRect(); ptr.current = { x: e.clientX, y: e.clientY, fired: false, w: r.width, left: r.left }; };
  const onMove = (e) => {
    const p = ptr.current; if (!p || p.fired) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) { act(dx < 0 ? 'L' : 'R'); p.fired = true; } else if (dy < -30) { act('J'); p.fired = true; }
  };
  const onUp = (e) => { const p = ptr.current; ptr.current = null; if (!p || p.fired) return; const rel = (e.clientX - p.left) / p.w; act(rel < 0.33 ? 'L' : rel > 0.66 ? 'R' : 'J'); };

  const cfg = LEVELS[level - 1];
  return (
    <div className="mr-wrap">
      <div className="mr-stage">
        <canvas ref={canvasRef} className="mr-canvas" width={VW} height={VH} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { ptr.current = null; }} aria-label="Zone de jeu Moto Rush" />
        {(screen === 'playing' || screen === 'paused') && <button className="mr-pause" onClick={() => setScreen(screen === 'playing' ? 'paused' : 'playing')} aria-label={screen === 'playing' ? 'Pause' : 'Reprendre'}>{screen === 'playing' ? '⏸' : '▶'}</button>}
        {screen === 'count' && <div className="mr-count" aria-live="assertive">{count}</div>}
        {screen === 'menu' && (
          <div className="mr-overlay">
            <h2><img className="mr-logo" src="/assets/moto/logo.webp" alt="Moto Rush" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> <small>bêta</small></h2>
            <p className="muted">Esquive les obstacles, saute par-dessus les bas, ramasse les pièces et atteins l’arrivée.</p>
            <div className="mr-levels">
              {LEVELS.map((l, i) => {
                const n = i + 1, ok = n <= save.unlocked, b = save.best[n];
                return (
                  <button key={l.name} className={`mr-level${ok ? '' : ' off'}`} disabled={!ok} onClick={() => start(n)}>
                    <b>{ok ? n : '🔒'}</b><span>{l.name}<small>{l.goal} m{b ? ` · ${'★'.repeat(b.stars)}${'☆'.repeat(3 - b.stars)}` : ''}</small></span>
                  </button>
                );
              })}
            </div>
            <p className="mr-help">↔ Glisse pour changer de voie · ↑ Glisse pour sauter</p>
            <p className="mr-note">Mode entraînement : cette version ne rapporte pas encore de pièces.</p>
            <button className="ghost-btn wide" onClick={onExit}>← Retour aux jeux</button>
          </div>
        )}
        {screen === 'paused' && (
          <div className="mr-overlay small">
            <h2>Pause</h2>
            <button className="gold-btn wide" onClick={() => setScreen('playing')}>Reprendre</button>
            <button className="ghost-btn wide" onClick={() => start(level)}>Recommencer</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>Niveaux</button>
          </div>
        )}
        {screen === 'result' && result && (
          <div className="mr-overlay small">
            <h2>{result.won ? '🏁 Arrivée !' : '💥 Chute !'}</h2>
            <p className="mr-stars" aria-label={`${result.stars} étoiles sur 3`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</p>
            <p>{result.distance} m sur {result.goal} m · 🪙 {result.coins} · ♥ {result.lives}</p>
            {result.won && level < LEVELS.length && <button className="gold-btn wide" onClick={() => start(level + 1)}>Niveau suivant →</button>}
            <button className={result.won ? 'ghost-btn wide' : 'gold-btn wide'} onClick={() => start(level)}>Rejouer</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>Niveaux</button>
          </div>
        )}
      </div>
    </div>
  );
}
