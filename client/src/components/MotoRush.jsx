import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TICK, LEVELS, ROW, FIRST_ROW, START_LIVES, createSim, step, summary } from '../../../shared/motoSim.js';

// ORQIVANA MOTO RUSH (bêta) — course d'obstacles en vue arrière, 3 voies.
// Boutons ◀ ▶ ou inclinaison du téléphone pour diriger, ACCÉLÉRER et FREIN. Aucune pièce sur la route : le jeton n'apparaît qu'à l'arrivée.
const VW = 540, VH = 960, HORIZON = 300, BIKE_Y = 800, LANE_W = 150, NEAR = 5, K = 22, FAR = 230;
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
const ART_NAMES = ['bike-c', 'bike-a', 'bike-b', 'truck', 'barrier', 'cone', 'oil', 'bg-day', 'bg-sunset', 'bg-night', 'logo'];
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
    const W = { truck: 0.92, barrier: 0.92, cone: 0.4, oil: 1.0 }[type]; sprite(ctx, im, x, y, w * W); return;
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

function drawHud(ctx, sim) {
  const f = Math.min(1, sim.z / sim.cfg.goal);
  ctx.fillStyle = 'rgba(6,22,38,.72)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(16, 14, VW - 32, 56, 16); else ctx.rect(16, 14, VW - 32, 56); ctx.fill();
  ctx.font = '900 22px system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (let i = 0; i < START_LIVES; i++) { ctx.globalAlpha = i < sim.lives ? 1 : 0.25; ctx.fillStyle = '#ff4d6a'; ctx.fillText('♥', 28 + i * 26, 42); }
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 20px system-ui';
  ctx.fillText(`${Math.min(sim.cfg.goal, Math.floor(sim.z))} m`, VW / 2 + 6, 42);
  ctx.textAlign = 'right'; ctx.font = '900 22px system-ui'; ctx.fillStyle = '#7ff2d8'; ctx.fillText(`${Math.round(sim.kmh)} km/h`, VW - 28, 42);
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(24, 78, VW - 48, 8);
  ctx.fillStyle = '#ffd24a'; ctx.fillRect(24, 78, (VW - 48) * f, 8);
  ctx.font = '18px system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText('🏍', 24 + (VW - 48) * f, 83); ctx.textAlign = 'right'; ctx.fillText('🏁', VW - 20, 83);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export default function MotoRush({ onExit }) {
  const canvasRef = useRef(null);
  const g = useRef({ sim: null, inputs: [], pending: null, cmd: { s: 0, g: false, b: false }, btn: { L: false, R: false, G: false, B: false }, keys: {}, gamma: 0, base: 0, tilt: false, acc: 0, last: 0, hitFlash: 0 });
  const [screen, setScreen] = useState('menu'); // menu | count | playing | paused | result
  const [level, setLevel] = useState(1);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState(null);
  const [save, setSave] = useState(loadSave);
  const [tiltOn, setTiltOn] = useState(false);
  const [sensorMsg, setSensorMsg] = useState('Commandes tactiles disponibles si le capteur n’est pas autorisé.');
  useEffect(() => { ART_NAMES.forEach(art); }, []);

  const releaseAll = useCallback(() => { const s = g.current; s.btn = { L: false, R: false, G: false, B: false }; s.keys = {}; }, []);

  const start = useCallback((lv) => {
    const s = g.current; releaseAll();
    s.sim = createSim({ seed: newSeed(), level: lv }); s.inputs = []; s.pending = null; s.cmd = { s: 0, g: false, b: false }; s.acc = 0; s.last = 0; s.hitFlash = 0; s.done = false;
    setLevel(lv); setResult(null); setCount(3); setScreen('count');
  }, [releaseAll]);

  useEffect(() => { // compte à rebours 3-2-1 ; l'inclinaison de départ sert de point neutre
    if (screen !== 'count') return undefined;
    let n = 3; setCount(3);
    const id = setInterval(() => { n -= 1; if (n <= 0) { clearInterval(id); g.current.base = g.current.gamma; setScreen('playing'); } else setCount(n); }, 700);
    return () => clearInterval(id);
  }, [screen]);

  const enableTilt = useCallback(async () => {
    try {
      if (typeof DeviceOrientationEvent === 'undefined') throw new Error('absent');
      if (typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') throw new Error('refusé'); }
      if (!g.current.listening) { window.addEventListener('deviceorientation', (e) => { if (e.gamma !== null && e.gamma !== undefined) g.current.gamma = e.gamma; }, { passive: true }); g.current.listening = true; }
      g.current.tilt = true; g.current.base = g.current.gamma; setTiltOn(true);
      setSensorMsg('Capteur activé : incline le téléphone doucement à gauche ou à droite.');
    } catch { g.current.tilt = false; setTiltOn(false); setSensorMsg('Capteur non disponible ou autorisation refusée. Les boutons ◀ ▶ restent actifs.'); }
  }, []);

  useEffect(() => {
    const map = { ArrowLeft: 'L', a: 'L', q: 'L', ArrowRight: 'R', d: 'R', ArrowUp: 'G', w: 'G', z: 'G', ' ': 'G', ArrowDown: 'B', s: 'B' };
    const onKey = (e) => { const m = map[e.key]; if (m) { e.preventDefault(); g.current.keys[m] = e.type === 'keydown'; } if (e.type === 'keydown' && e.key === 'Escape') setScreen((sc) => (sc === 'playing' ? 'paused' : sc === 'paused' ? 'playing' : sc)); };
    const onHide = () => setScreen((sc) => (sc === 'playing' ? 'paused' : sc));
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); document.addEventListener('visibilitychange', onHide);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', onHide); };
  }, []);

  useEffect(() => { if (screen !== 'playing') releaseAll(); }, [screen, releaseAll]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return undefined;
    const ctx = canvas.getContext('2d'); const s = g.current;
    let raf = 0, t0 = performance.now(), fr = 0;
    const lines = Array.from({ length: 14 }, (_, i) => i);
    const frame = (ts) => {
      const sim = s.sim;
      if (fr % 30 === 0) { const res = Math.min(1.25, Math.max(0.7, ((canvas.clientWidth || VW) * (window.devicePixelRatio || 1)) / VW)); const pw = Math.round(VW * res); if (canvas.width !== pw) { canvas.width = pw; canvas.height = Math.round(VH * res); } }
      fr += 1; ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
      const t = (ts - t0) / 1000;
      if (sim) {
        let dt = 0;
        if (screen === 'playing' && sim.status === 'playing') {
          // commandes du joueur : boutons, clavier, inclinaison
          const b = s.btn, k = s.keys;
          let raw = ((b.R || k.R) ? 1 : 0) - ((b.L || k.L) ? 1 : 0);
          if (s.tilt) { const tv = (s.gamma - s.base) / 22; raw += Math.abs(tv) < 0.06 ? 0 : tv; }
          const cmd = { s: Math.round(clamp(raw, -1, 1) * 20), g: !!(b.G || k.G), b: !!(b.B || k.B) };
          const diff = {}; if (cmd.s !== s.cmd.s) diff.s = cmd.s; if (cmd.g !== s.cmd.g) diff.g = cmd.g; if (cmd.b !== s.cmd.b) diff.b = cmd.b;
          if (Object.keys(diff).length) { s.pending = { ...(s.pending || {}), ...diff }; s.cmd = cmd; }
          dt = Math.min(0.1, (ts - (s.last || ts)) / 1000); s.last = ts; s.acc += dt; let n = 0;
          while (s.acc >= TICK && n < 6 && sim.status === 'playing') {
            if (s.pending) s.inputs.push({ t: sim.tick, ...s.pending });
            step(sim, s.pending || undefined); s.pending = null; s.acc -= TICK; n += 1;
            for (const ev of sim.events) if (ev.type === 'hit') s.hitFlash = 0.5;
            sim.events.length = 0;
          }
          if (n === 6) s.acc = 0;
          s.hitFlash = Math.max(0, s.hitFlash - dt);
        } else s.last = ts;
        drawRoad(ctx, sim.z, level);
        // objets (obstacles fixes et véhicules) : du plus loin au plus proche
        const items = []; const cx = VW / 2;
        const first = Math.max(0, Math.floor((sim.z - 8) / ROW) - FIRST_ROW);
        for (let n = first; n < sim.rows.length; n++) { const row = sim.rows[n], d = row.z - sim.z; if (d > FAR) break; if (d < -6) continue; for (let k = 0; k < 3; k++) if (row.cells[k]) items.push({ d, lane: k - 1, type: row.cells[k] }); }
        for (const e of sim.traffic) { const d = e.z - sim.z; if (d > -6 && d < FAR) items.push({ d, lane: e.lane, type: 'truck' }); }
        items.sort((a, b2) => b2.d - a.d);
        for (const it of items) { const r = scaleAt(it.d); drawThing(ctx, it.type, cx + it.lane * LANE_W * r, yAt(it.d), r, t); }
        // lignes de vitesse (légères)
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.beginPath();
        const sp = Math.min(1, sim.kmh / 150);
        for (const i of lines) { const a = (i / lines.length) * 2 - 1, off = ((t * (0.8 + sp * 1.6) + i * 0.37) % 1); const x0 = cx + a * 60, y0 = HORIZON + 12; ctx.moveTo(x0 + a * 280 * off, y0 + 520 * off * off); ctx.lineTo(x0 + a * 280 * (off + 0.12 * sp), y0 + 520 * (off + 0.12 * sp) ** 2); }
        ctx.stroke();
        drawBike(ctx, cx + sim.x * LANE_W, BIKE_Y - 52, clamp(sim.vx / 2.4, -1, 1) * 0.4, sim.invul > 0 && Math.floor(sim.invul / 5) % 2 === 0);
        drawHud(ctx, sim);
        if (s.hitFlash > 0) { ctx.fillStyle = `rgba(255,40,40,${Math.min(0.35, s.hitFlash)})`; ctx.fillRect(0, 0, VW, VH); }
        if (screen === 'count') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, VW, VH); }
        if (sim.status !== 'playing' && !s.done) {
          s.done = true; const r = summary(sim); setResult(r); setScreen('result');
          setSave((old) => {
            const best = { ...old.best }; const bb = best[level] || { dist: 0, stars: 0 };
            best[level] = { dist: Math.max(bb.dist, r.distance), stars: Math.max(bb.stars, r.stars) };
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

  // boutons maintenus (plusieurs doigts possibles en même temps)
  const hold = (key) => ({
    onPointerDown: (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* facultatif */ } g.current.btn[key] = true; e.currentTarget.classList.add('pressed'); },
    onPointerUp: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onPointerCancel: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onLostPointerCapture: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onContextMenu: (e) => e.preventDefault(),
  });

  const driving = screen === 'playing' || screen === 'paused' || screen === 'count';
  return (
    <div className="mr-wrap">
      <div className="mr-stage">
        <canvas ref={canvasRef} className="mr-canvas" width={VW} height={VH} aria-label="Zone de jeu Moto Rush" />
        {driving && (
          <div className="mr-controls" aria-label="Commandes de conduite">
            <div className="mr-steer">
              <button className="mr-btn steer" aria-label="Tourner à gauche" {...hold('L')}>◀</button>
              <button className="mr-btn steer" aria-label="Tourner à droite" {...hold('R')}>▶</button>
            </div>
            <div className="mr-pedals">
              <button className="mr-btn brake" aria-label="Frein" {...hold('B')}><span>▰</span><b>FREIN</b></button>
              <button className="mr-btn gas" aria-label="Accélérer" {...hold('G')}><span>⚡</span><b>ACCÉLÉRER</b></button>
            </div>
          </div>
        )}
        {(screen === 'playing' || screen === 'paused') && <button className="mr-pause" onClick={() => setScreen(screen === 'playing' ? 'paused' : 'playing')} aria-label={screen === 'playing' ? 'Pause' : 'Reprendre'}>{screen === 'playing' ? 'Ⅱ' : '▶'}</button>}
        {screen === 'count' && <div className="mr-count" aria-live="assertive">{count}</div>}
        {screen === 'menu' && (
          <div className="mr-overlay">
            <h2><img className="mr-logo" src="/assets/moto/logo.webp" alt="Moto Rush" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> <small>bêta</small></h2>
            <p className="muted">Évite les obstacles, dépasse les véhicules et atteins la ligne d’arrivée.</p>
            <ul className="mr-rules">
              <li>Incline ton téléphone ou utilise ◀ ▶ pour diriger.</li>
              <li>Maintiens <b>ACCÉLÉRER</b> pour prendre de la vitesse, <b>FREIN</b> pour ralentir.</li>
              <li><b>Aucune pièce sur la route.</b> Le jeton de victoire n’apparaît qu’à l’arrivée.</li>
            </ul>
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
            <button className="ghost-btn wide" onClick={enableTilt}>{tiltOn ? '✓ Capteur de mouvement activé' : 'ACTIVER LE CAPTEUR DE MOUVEMENT'}</button>
            <p className="mr-note">{sensorMsg}</p>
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
            {result.won ? (
              <>
                <div className="mr-token" aria-hidden="true">★</div>
                <h2>Parcours terminé !</h2>
                <p className="mr-stars" aria-label={`${result.stars} étoiles sur 3`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</p>
                <p><b>Jeton de victoire</b> obtenu à l’arrivée. {result.hits === 0 ? 'Sans aucune collision !' : `${result.hits} collision${result.hits > 1 ? 's' : ''}.`}</p>
                <p className="mr-note">Bêta : récompense visuelle uniquement. Aucune pièce ni Pi n’est transféré pour l’instant.</p>
              </>
            ) : (
              <>
                <h2>💥 Course terminée</h2>
                <p>Tu as épuisé tes vies après {result.distance} m sur {result.goal} m. Réessaie pour atteindre l’arrivée.</p>
              </>
            )}
            {result.won && level < LEVELS.length && <button className="gold-btn wide" onClick={() => start(level + 1)}>Niveau suivant →</button>}
            <button className={result.won ? 'ghost-btn wide' : 'gold-btn wide'} onClick={() => start(level)}>{result.won ? 'Rejouer' : 'Recommencer'}</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>Niveaux</button>
          </div>
        )}
      </div>
    </div>
  );
}
