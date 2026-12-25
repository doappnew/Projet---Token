import CoinShop from './CoinShop.jsx';
import { T } from '../gameText.js';
import { useLang } from '../i18n.js';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Logo } from './ui.jsx';
import { W, H, TICK, MIN_SHOT_GAP, levelConfig, createSim, step, WEAPONS, trophyAt } from '../../../shared/aquaSim.js';

// ORQIVANA AQUA HUNT. Le dessin et les sensations sont côté navigateur ; le résultat, les pièces et l'XP
// viennent uniquement du serveur, qui rejoue la partie à partir des tirs envoyés à la fin.

const rand = (a, b) => a + Math.random() * (b - a); // effets visuels seulement (jamais la simulation)

const AQUA_SPECIES = ['clownfish','blue-tang','yellow-tang','butterflyfish','lionfish','grouper','barracuda','pufferfish','sunfish','manta-ray','sea-turtle','hammerhead','reef-shark','moray-eel','anglerfish'];
const aquaSprites = {};
const aquaArt = {}; // décors peints optionnels : /assets/aqua/art/{background,foreground,cannon}.webp (repli : dessin vectoriel)
const aquaSheets = {}; // planches image par image (4 colonnes x 2 lignes), cosmétiques ; repli : illustration fixe
// Les 16 illustrations ne sont chargées qu'à l'ouverture d'Aqua Hunt ; en attendant, un dessin géométrique les remplace.
function loadSprites() {
  if (typeof Image === 'undefined') return;
  [...AQUA_SPECIES, 'blue-whale'].forEach((name) => {
    if (aquaSprites[name]) return;
    const img = new Image(); img.decoding = 'async'; img.src = `/assets/aqua/${name}.webp`; aquaSprites[name] = img;
  });
  ['background', 'foreground', 'cannon'].forEach((n) => { if (aquaArt[n]) return; const im = new Image(); im.decoding = 'async'; im.onerror = () => { aquaArt[n] = null; }; im.src = `/assets/aqua/art/${n}.webp`; aquaArt[n] = im; });
  if (!aquaSheets.clownfish) { const sh = new Image(); sh.decoding = 'async'; sh.src = '/assets/aqua/sheets/clownfish-swim.webp'; aquaSheets.clownfish = sh; }
}
// ctx.roundRect n'existe pas sur les anciens Android/WebView : repli avec des arcs
function rrect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}
function drawCoral(ctx, x, y, scale, hue, time) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const color = `hsl(${hue},78%,58%)`;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 8;
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(time * 1.2 + i) * 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(i * 7, -22, i * 13 + sway, -38, i * 15 + sway, -58 - Math.abs(i) * 5); ctx.stroke();
    ctx.beginPath(); ctx.arc(i * 15 + sway, -58 - Math.abs(i) * 5, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// Caustiques : fines ondulations de lumière, purement décoratives
// Eau : réseau de lumière (caustiques) qui ondule + particules en suspension
let causticTile = null;
function getCaustics() {
  if (causticTile || typeof document === 'undefined') return causticTile;
  const sz = 256, c = document.createElement('canvas'); c.width = c.height = sz;
  const x = c.getContext('2d'), im = x.createImageData(sz, sz), T = Math.PI * 2;
  for (let j = 0; j < sz; j++) for (let i = 0; i < sz; i++) {
    const u = (i / sz) * T, v = (j / sz) * T;
    const a = Math.sin(u * 2 + Math.sin(v * 3) * 1.2) + Math.sin(v * 2 + Math.sin(u * 3 + 1) * 1.2) + Math.sin((u + v) * 3) * 0.6;
    const t = Math.pow(1 - Math.min(1, Math.abs(a) * 1.5), 3), k = (j * sz + i) * 4;
    im.data[k] = 205; im.data[k + 1] = 246; im.data[k + 2] = 255; im.data[k + 3] = t * 255;
  }
  x.putImageData(im, 0, 0); return (causticTile = c);
}
const PERF = { q: (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ? 1 : 0 };
const artCache = {};
// Les grandes images du décor (2480×1240) sont réduites une seule fois, pas à chaque image.
function scaledArt(name) {
  const im = aquaArt[name];
  if (!artCache[name]) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(im, 0, 0, W, H); artCache[name] = c; }
  return artCache[name];
}
function drawWater(ctx, time) {
  const tile = PERF.q >= 1 ? null : getCaustics();
  if (tile) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const ts = 520, layers = [[0.07, 12, 5, 1], [0.045, -9, 7, 0.75]];
    for (const [alpha, vx, vy, sc] of layers) {
      ctx.globalAlpha = alpha; const size = ts * sc;
      const ox = ((time * vx) % size + size) % size, oy = ((time * vy) % size + size) % size;
      for (let x = -ox; x < W; x += size) for (let y = -oy; y < H; y += size) ctx.drawImage(tile, x, y, size, size);
    }
    ctx.restore();
  }
  ctx.save(); ctx.fillStyle = '#e8fbff';
  for (let i = 0, nSnow = PERF.q >= 1 ? 24 : 60; i < nSnow; i++) { // neige marine : petites particules qui dérivent lentement
    const x = (i * 97 + Math.sin(time * 0.25 + i) * 22) % W, y = (i * 53 + time * (5 + (i % 5) * 2)) % H;
    ctx.globalAlpha = 0.12 + (i % 4) * 0.05; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// Couches fixes : eau lumineuse, récifs colorés, épave, corail au premier plan. Dessinées UNE fois par type de niveau puis recopiées.
const bgCache = {};
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const CORAL_COLORS = ['#ff5fa2', '#ff8a3d', '#a64dff', '#ffd23f', '#3ee0d0', '#ff4d6d', '#7b5cff'];
function branchCoral(ctx, rnd, x, y, len, ang, depth, color, w) {
  if (depth === 0 || len < 6) return;
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
  const n = depth > 2 ? 2 : 3;
  for (let k = 0; k < n; k++) branchCoral(ctx, rnd, x2, y2, len * (0.66 + rnd() * 0.1), ang + (k - (n - 1) / 2) * (0.62 + rnd() * 0.2), depth - 1, color, Math.max(2, w * 0.7));
}
function brainCoral(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2;
  for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x, y, r * k / 4, r * 0.72 * k / 4, 0, Math.PI, 0); ctx.stroke(); }
}
function tubeCoral(ctx, rnd, x, y, color) {
  for (let k = 0; k < 4; k++) {
    const tx = x + (k - 1.5) * 15, th = 40 + rnd() * 50;
    ctx.fillStyle = color; ctx.beginPath(); rrect(ctx, tx - 7, y - th, 14, th, 7); ctx.fill();
    ctx.fillStyle = 'rgba(40,0,60,.55)'; ctx.beginPath(); ctx.ellipse(tx, y - th + 3, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function fanCoral(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  for (let k = -7; k <= 7; k++) { const a = -Math.PI / 2 + k * 0.17; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(x, y, r * 0.66, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke();
}
function drawReefCluster(ctx, rnd, x, y, sc) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  const c = () => CORAL_COLORS[Math.floor(rnd() * CORAL_COLORS.length)];
  brainCoral(ctx, -40, 0, 34, c());
  branchCoral(ctx, rnd, 10, 0, 46, -Math.PI / 2 - 0.2, 4, c(), 9);
  branchCoral(ctx, rnd, 55, 0, 36, -Math.PI / 2 + 0.3, 4, c(), 8);
  tubeCoral(ctx, rnd, -95, 0, c());
  fanCoral(ctx, 100, 0, 52, c());
  ctx.restore();
}
function drawWreck(ctx, deep) {
  ctx.save(); ctx.globalAlpha = deep ? 0.7 : 0.85; ctx.fillStyle = deep ? '#06101c' : '#0a3566'; ctx.strokeStyle = deep ? '#17406a' : '#3f9bd6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(150, 470); ctx.lineTo(190, 372); ctx.quadraticCurveTo(330, 350, 460, 388); ctx.lineTo(500, 470); ctx.closePath(); ctx.fill(); ctx.stroke(); // coque
  ctx.fillRect(255, 238, 9, 140); ctx.fillRect(345, 268, 8, 112);                                                                                       // mâts
  ctx.beginPath(); ctx.moveTo(264, 244); ctx.lineTo(336, 300); ctx.lineTo(264, 316); ctx.closePath(); ctx.fill();                                      // voile déchirée
  ctx.strokeStyle = deep ? '#0b1f33' : '#14507c'; ctx.lineWidth = 3;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(215 + k * 45, 382); ctx.lineTo(205 + k * 46, 462); ctx.stroke(); }                           // membrures
  ctx.restore();
}
function staticBackground(level) {
  const deep = level >= 4, key = deep ? 1 : 0;
  if (bgCache[key]) return bgCache[key];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), rnd = seeded(deep ? 77 : 33);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (deep) { g.addColorStop(0, '#07173a'); g.addColorStop(0.5, '#0a2f63'); g.addColorStop(1, '#04162e'); }
  else { g.addColorStop(0, '#34c6f0'); g.addColorStop(0.35, '#1a95d8'); g.addColorStop(0.75, '#0d5fa8'); g.addColorStop(1, '#093d7a'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(520, 0, 10, 520, 0, deep ? 330 : 640);
  glow.addColorStop(0, deep ? 'rgba(90,200,255,.35)' : 'rgba(215,255,255,.75)'); glow.addColorStop(1, 'rgba(60,180,240,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  drawWreck(ctx, deep);
  // récif lointain : collines violettes/bleues avec petits coraux
  ctx.fillStyle = deep ? 'rgba(14,34,84,.9)' : 'rgba(40,70,170,.55)';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 170); ctx.quadraticCurveTo(160, H - 250, 330, H - 150); ctx.quadraticCurveTo(520, H - 230, 700, H - 140); ctx.quadraticCurveTo(860, H - 210, W, H - 150); ctx.lineTo(W, H); ctx.fill();
  for (let k = 0; k < 9; k++) { ctx.save(); ctx.globalAlpha = 0.7; branchCoral(ctx, rnd, 50 + k * 110 + rnd() * 30, H - 140 - rnd() * 40, 40 + rnd() * 22, -Math.PI / 2, 3, deep ? '#3a4fc0' : CORAL_COLORS[(k * 3) % 7], 11); ctx.restore(); }
  // sable
  const sand = ctx.createLinearGradient(0, H - 95, 0, H); sand.addColorStop(0, deep ? '#1d3b55' : '#d8b878'); sand.addColorStop(1, deep ? '#0a1a2c' : '#a98345');
  ctx.fillStyle = sand; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 62); ctx.quadraticCurveTo(250, H - 100, 500, H - 70); ctx.quadraticCurveTo(760, H - 96, W, H - 58); ctx.lineTo(W, H); ctx.fill();
  // premier plan : amas de coraux colorés (gauche, droite, un petit au centre-gauche)
  drawReefCluster(ctx, rnd, 110, H - 22, 1.05);
  drawReefCluster(ctx, rnd, 905, H - 18, 1.1);
  drawReefCluster(ctx, rnd, 330, H - 8, 0.62);
  drawReefCluster(ctx, rnd, 700, H - 8, 0.6);
  if (deep) { ctx.fillStyle = 'rgba(2,10,31,.28)'; ctx.fillRect(0, 0, W, H); }
  return (bgCache[key] = c);
}
// Algues qui ondulent (seule partie animée du décor, très légère)
function drawSeaweed(ctx, time, deep) {
  ctx.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    const bx = 20 + k * 118 + (k % 2) * 30, h = 70 + (k % 3) * 34;
    ctx.strokeStyle = deep ? '#17806f' : (k % 2 ? '#34c46a' : '#1fa05c'); ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(bx, H - 18);
    ctx.quadraticCurveTo(bx + Math.sin(time * 1.1 + k) * 18, H - 18 - h * 0.5, bx + Math.sin(time * 1.1 + k + 1.4) * 26, H - 18 - h); ctx.stroke();
  }
}
const BUBBLE_FILL = [0, 1, 2, 3].map((k) => `rgba(197,246,255,${0.18 + k * 0.08})`);
function waitAssets(onProgress) {
  loadSprites();
  const imgs = [...Object.values(aquaSprites), aquaSheets.clownfish, aquaArt.background, aquaArt.foreground, aquaArt.cannon].filter(Boolean);
  let done = 0;
  return Promise.all(imgs.map((im) => new Promise((r) => {
    const ok = () => { done += 1; onProgress(done / imgs.length); r(); };
    if (im.complete) ok(); else { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); }
  })));
}
const artReady = (n) => !!(aquaArt[n] && aquaArt[n].complete && aquaArt[n].naturalWidth);
function drawBackground(ctx, time, level = 1) {
  const deep = level >= 4;
  if (artReady('background')) ctx.drawImage(scaledArt('background'), 0, 0); else ctx.drawImage(staticBackground(level), 0, 0);
  if (artReady('background') && deep) { ctx.fillStyle = 'rgba(2,12,40,.22)'; ctx.fillRect(0, 0, W, H); } // niveaux profonds : même décor, plus sombre
  // faisceaux de lumière
  const nBeam = PERF.q >= 1 ? 5 : 11, nBub = PERF.q >= 1 ? 22 : 45;
  for (let i = 0; i < nBeam; i++) {
    const x = 40 + i * (PERF.q >= 1 ? 209 : 95) + Math.sin(time * 0.18 + i) * 20;
    ctx.fillStyle = `rgba(116,225,255,${deep ? 0.025 : 0.055})`;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 18, 0); ctx.lineTo(x + 155, H); ctx.lineTo(x + 88, H); ctx.closePath(); ctx.fill();
  }
  if (!artReady('background')) drawSeaweed(ctx, time, deep);
  if (artReady('foreground')) ctx.drawImage(scaledArt('foreground'), 0, 0);
  for (let i = 0; i < nBub; i++) {
    const x = (i * 83 * (45 / nBub) + Math.sin(time * 0.32 + i) * 19) % W, y = H - ((time * 20 + i * 59) % (H + 20));
    ctx.fillStyle = BUBBLE_FILL[i % 4]; ctx.beginPath(); ctx.arc(x, y, 1.3 + (i % 4) * 0.65, 0, Math.PI * 2); ctx.fill();
  }
  if (deep) { // lueurs des profondeurs (sans flou coûteux : deux cercles superposés)
    for (let i = 0; i < 22; i++) {
      const x = (i * 47 + Math.sin(time * 0.5 + i) * 30) % W, y = (i * 71 + time * 12) % H, r = 2 + (i % 3);
      ctx.fillStyle = 'rgba(71,235,255,.16)'; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,245,255,.6)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawObstacle(ctx, o) {
  ctx.save(); ctx.translate(o.x, o.y);
  const sh = ctx.createRadialGradient(0, o.r * 0.8, 1, 0, o.r * 0.8, o.r * 1.1); sh.addColorStop(0, 'rgba(0,25,70,.4)'); sh.addColorStop(1, 'rgba(0,25,70,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(0, o.r * 0.8, o.r * 1.1, o.r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  const rock = o.kind === 'rock';
  const g = ctx.createRadialGradient(-o.r * 0.35, -o.r * 0.45, 2, 0, 0, o.r * 1.15);
  if (rock) { g.addColorStop(0, '#88a9b8'); g.addColorStop(.55, '#46738c'); g.addColorStop(1, '#1f4058'); }
  else { g.addColorStop(0, '#ffb08a'); g.addColorStop(.5, '#d2587a'); g.addColorStop(1, '#6e2450'); }
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-o.r, o.r * 0.3); ctx.bezierCurveTo(-o.r * 1.05, -o.r * 0.75, -o.r * 0.3, -o.r * 1.05, o.r * 0.25, -o.r * 0.92); ctx.bezierCurveTo(o.r * 0.95, -o.r * 0.8, o.r * 1.1, o.r * 0.1, o.r * 0.7, o.r * 0.74); ctx.quadraticCurveTo(0, o.r * 0.95, -o.r, o.r * 0.3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,20,40,.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.strokeStyle = rock ? 'rgba(10,30,50,.45)' : 'rgba(80,10,40,.35)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-o.r * 0.7 + k * o.r * 0.38, -o.r * 0.5); ctx.quadraticCurveTo(-o.r * 0.4 + k * o.r * 0.3, o.r * 0.1, -o.r * 0.6 + k * o.r * 0.4, o.r * 0.6); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}
let showBossLabel = true;

// ---------- Son : musique douce générée (aucun fichier) + coup de feu, crépitement du feu, pièces ----------
function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ctx = new AC(), master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  // Chaîne de sortie anti-craquements : marge de volume + limiteur (le compresseur sert de limiteur) pour que musique + coups ne saturent jamais
  try { comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.18; } catch (e) { console.warn('limiteur', e); }
  const OUT = 0.8; master.gain.value = OUT; master.connect(comp); comp.connect(ctx.destination);
  const music = ctx.createGain(); music.gain.value = 0.75; music.connect(master);
  const delay = ctx.createDelay(1.5), fb = ctx.createGain(), wet = ctx.createGain(); // écho doux, comme une grande salle
  delay.delayTime.value = 0.42; fb.gain.value = 0.38; wet.gain.value = 0.55; delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(music);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate), nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // Musique entraînante mais douce : 104 battements/minute, do majeur, basse ronde, marimba qui joue, petit charleston
  const BPM = 104, S16 = 60 / BPM / 4;
  const CH = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]; // Do, La m, Fa, Sol (demi-tons autour de do)
  const ROOT = [130.81, 110, 87.31, 98];                         // basses : do, la, fa, sol
  const semi = (n) => 261.63 * 2 ** (n / 12);
  let timer = 0, nextT = 0, step = 0, on = true, cur = null, shotChain = null, lastHit = 0;
  const FILES = { immersive: '/assets/aqua/audio/immersive.mp3', electro: '/assets/aqua/audio/electro.mp3', epic: '/assets/aqua/audio/epic.mp3' };
  const MUSIC_VOL = 0.6;
  const els = {}, gains = {}, trackBus = ctx.createGain(); trackBus.gain.value = MUSIC_VOL; trackBus.connect(master);
  const startSynth = () => { if (timer) return; nextT = ctx.currentTime + 0.1; tickMusic(); timer = setInterval(tickMusic, 300); }; // secours si un fichier ne charge pas
  const stopSynth = () => { if (timer) { clearInterval(timer); timer = 0; } };
  const getTrack = (n) => {
    if (els[n]) return els[n];
    const el = new Audio(FILES[n]); el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(el).connect(g); g.connect(trackBus);
    el.addEventListener('error', () => { if (cur === n && on) startSynth(); });
    els[n] = el; gains[n] = g; return el;
  };
  const pad = (f, t, dur) => {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 1400;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.6); g.gain.setValueAtTime(0.05, t + dur - 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(music); o.start(t); o.stop(t + dur + 0.1);
  };
  const mallet = (f, t, vol = 0.2) => { // marimba : sinus + harmonique qui s'éteint vite
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); o2.connect(g); g.connect(music); g.connect(delay); o.start(t); o2.start(t); o.stop(t + 0.55); o2.stop(t + 0.55);
  };
  const bass = (f, t, dur) => {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 500;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.34, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(lp); lp.connect(g); g.connect(music); o.start(t); o.stop(t + dur + 0.05);
  };
  const ARP = [0, 2, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 1]; // motif sur les notes de l'accord
  const tickMusic = () => {
    while (nextT < ctx.currentTime + 0.8) {
      const bar = Math.floor(step / 16) % 4, k = step % 16, ch = CH[bar];
      if (k === 0) { ch.forEach((n, i) => pad(semi(n), nextT + i * 0.02, S16 * 16)); }
      if (k % 4 === 0) { tone(nextT, 120, 42, 0.16, 0.5, 'sine'); }                                  // grosse caisse douce sur chaque temps
      if (k % 4 === 2) noise(nextT, 0.04, 'highpass', 7500, 0.12);                                   // charleston sur les contretemps
      if (k === 4 || k === 12) noise(nextT, 0.09, 'bandpass', 2200, 0.18, 1.2);                      // caisse claire légère
      if (k % 8 === 0 || k === 6 || k === 14) bass(ROOT[bar], nextT, S16 * 3);
      if (step % 2 === 0 || Math.random() < 0.3) mallet(semi(ch[ARP[k]] + (k % 4 === 3 ? 24 : 12)), nextT + (step % 2 ? S16 * 0.02 : 0));
      nextT += S16; step += 1;
    }
  };
  const noise = (t, dur, type, freq, vol, q = 1) => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noiseBuf;
    f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
  };
  const tone = (t, f0, f1, dur, vol, type = 'sine') => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); // attaque de 4 ms : pas de clic
  };
  return {
    ctx,
    setOn(v) { on = v; master.gain.setTargetAtTime(v ? OUT : 0, ctx.currentTime, 0.05); },
    // Les trois musiques du jeu (créées par le développeur) : « immersive » = chargement et menu, « electro » = partie,
    // « epic » = arrivée et passage de la baleine. On passe de l'une à l'autre en fondu.
    startMusic(name = 'electro') { try { ctx.resume(); } catch { /* facultatif */ } this.setTrack(name); this.unlock(); },
    // Le navigateur peut refuser la lecture tant que le joueur n'a pas touché l'écran : on réessaie à chaque geste.
    unlock() {
      try { if (ctx.state !== 'running') ctx.resume(); const el = cur && els[cur]; if (el && el.paused && on) el.play().catch(() => {}); } catch { /* facultatif */ }
    },
    setTrack(name, fade = 1.6) {
      if (!FILES[name]) return; if (cur === name) return; cur = name; stopSynth(); const t = ctx.currentTime;
      for (const n of Object.keys(FILES)) {
        if (n === name) {
          const el = getTrack(n); if (n === 'epic') { try { el.currentTime = 0; } catch { /* facultatif */ } }
          el.play().catch(() => {}); gains[n].gain.cancelScheduledValues(t); gains[n].gain.setValueAtTime(gains[n].gain.value, t); gains[n].gain.linearRampToValueAtTime(1, t + fade);
        } else if (els[n]) {
          gains[n].gain.cancelScheduledValues(t); gains[n].gain.setValueAtTime(gains[n].gain.value, t); gains[n].gain.linearRampToValueAtTime(0, t + fade);
          setTimeout(() => { if (cur !== n) els[n].pause(); }, fade * 1000 + 100);
        }
      }
    },
    stopMusic() { cur = null; stopSynth(); const t = ctx.currentTime; for (const n of Object.keys(els)) { gains[n].gain.cancelScheduledValues(t); gains[n].gain.setValueAtTime(gains[n].gain.value, t); gains[n].gain.linearRampToValueAtTime(0, t + 0.6); setTimeout(() => { if (cur !== n) els[n].pause(); }, 700); } },
    suspend() { try { ctx.suspend(); if (cur && els[cur]) els[cur].pause(); } catch { /* facultatif */ } }, resume() { try { ctx.resume(); if (cur && els[cur]) els[cur].play().catch(() => {}); } catch { /* facultatif */ } },
    shot(w = 0) { // COUP DE FEU PUISSANT : claquement, souffle grave, gros « boum » ; chaîne audio unique (aucun nœud lourd recréé à chaque tir)
      if (!on) return; const t = ctx.currentTime, k = Math.min(1.5, 1 + w * 0.2);
      if (!shotChain) { // créée une fois : saturation douce + petit écho
        const bus = ctx.createGain(); bus.gain.value = 0.9; const sat = ctx.createWaveShaper(), cv = new Float32Array(512);
        for (let i = 0; i < 512; i++) { const x = (i / 255.5) - 1; cv[i] = Math.tanh(1.9 * x) / Math.tanh(1.9); } sat.curve = cv;
        const out = ctx.createGain(); out.gain.value = 0.85; const echo = ctx.createGain(); echo.gain.value = 0.1;
        bus.connect(sat); sat.connect(out); out.connect(master); sat.connect(echo); echo.connect(delay); shotChain = bus;
      }
      const bus = shotChain;
      // la musique baisse une fraction de seconde : le coup « claque » plus fort sans que l'ensemble sature
      trackBus.gain.cancelScheduledValues(t); trackBus.gain.setTargetAtTime(MUSIC_VOL * 0.4, t, 0.006); trackBus.gain.setTargetAtTime(MUSIC_VOL, t + 0.22, 0.14);
      const n = (dur, type, freq, vol, q = 1) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(bus); src.start(t, Math.random() * 0.2); src.stop(t + dur + 0.02); };
      const o = (f0, f1, dur, vol, type = 'sine') => { const os = ctx.createOscillator(), g = ctx.createGain(); os.type = type; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); os.connect(g); g.connect(bus); os.start(t); os.stop(t + dur + 0.02); }; // attaque de 4 ms : pas de « clic » au démarrage
      n(0.025, 'highpass', 2200, 0.3 * k);                  // petit claquement (discret : on veut de la BASSE)
      n(0.28 + w * 0.06, 'lowpass', 520 - w * 60, 1.0 * k); // souffle grave et rond
      o(260 - w * 25, 70, 0.14, 0.7 * k, 'triangle');        // corps du coup : on le sent dans le haut-parleur du téléphone
      o(150, 42, 0.22 + w * 0.05, 1.1 * k);                  // GROSSE BASSE
      o(95, 30, 0.45 + w * 0.08, 1.0, 'sine');               // sous-grave qui fait vibrer
      if (w >= 2) o(70, 26, 0.65, 0.8, 'sine');              // gros pistolets : encore plus profond
      if (w >= 3) n(0.4, 'lowpass', 300, 0.9);               // Titan : souffle de canon
    },
    hit(w = 0) { // le feu qui crépite à l'impact
      if (!on) return; const t = ctx.currentTime; if (t - lastHit < 0.07) return; lastHit = t; // pas plus d'un crépitement toutes les 70 ms
      noise(t, 0.22, 'bandpass', 700, 0.35, 0.7); for (let i = 0; i < 2 + (w >= 2 ? 1 : 0); i++) noise(t + 0.03 + Math.random() * 0.2, 0.025, 'highpass', 2500 + Math.random() * 3000, 0.25);
    },
    chime(i = 0) { if (!on) return; const t = ctx.currentTime, f = 880 * (1 + (i % 4) * 0.12); tone(t, f, f, 0.22, 0.09); tone(t + 0.05, f * 1.5, f * 1.5, 0.28, 0.07); },
    win() { if (!on) return; const t = ctx.currentTime; [523.25, 659.25, 783.99].forEach((f, i) => tone(t + i * 0.08, f, f, 0.5, 0.18, 'triangle')); },
    dry() { if (!on) return; tone(ctx.currentTime, 300, 200, 0.06, 0.2, 'square'); },
  };
}
const gunImgCache = [];
function gunImg(k) { return gunImgCache[k] || (gunImgCache[k] = (gunCache[k] || (gunCache[k] = buildGun(k))).toDataURL('image/png')); }
const GUN_NAMES_L = [['Débutant', 'Beginner'], ['Récif', 'Reef'], ['Abyssal', 'Abyssal'], ['Titan', 'Titan']];
const gunName = (k) => T(...GUN_NAMES_L[k]);
const EN_NAMES = { 'Lanceur débutant': 'Beginner launcher', 'Lanceur récif': 'Reef launcher', 'Lanceur abyssal': 'Abyssal launcher', 'Lanceur titan': 'Titan launcher',
  'Récif tropical': 'Tropical reef', 'Jardin de corail': 'Coral garden', 'Épave oubliée': 'Forgotten wreck', 'Fosse lumineuse': 'Glowing trench', 'Territoire des géants': 'Giants’ territory' };
const nm = (n) => (n && T(n, EN_NAMES[n] || n));
const GUN_FILTER = ['none', 'hue-rotate(-55deg) saturate(1.1)', 'hue-rotate(65deg) saturate(1.15)', 'hue-rotate(150deg) saturate(1.3) brightness(1.05)'];
const GUN_GLOW = ['#35dfff', '#4de3c0', '#b58cff', '#ff6a3c'];
const fxSprites = {};
function fireSprite(col) { // boule de feu pré-dessinée (beaucoup plus rapide qu'un dégradé par particule)
  if (fxSprites[col]) return fxSprites[col];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},.9)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (fxSprites[col] = c);
}
let coinSprite = null;
function getCoinSprite() {
  if (coinSprite) return coinSprite;
  coinSprite = document.createElement('canvas'); coinSprite.width = coinSprite.height = 48; const x = coinSprite.getContext('2d');
  x.shadowColor = '#ffd23a'; x.shadowBlur = 6; hudCoin(x, 24, 24, 13); return coinSprite;
}
function drawFish(ctx, f, time) {
  const dir=f.vx>=0?1:-1, s=f.size;
  const phase=time*(f.boss?1.05:2.8)+f.phase*6.28;
  const bob=Math.sin(phase)*(f.boss?5:3), swim=Math.sin(phase*1.7)*(f.boss?.018:.045), roll=Math.sin(phase*.72)*(f.boss?.012:.035);
  // Species are selected from the deterministic hue generated by the shared simulation.
  const species=f.boss?'blue-whale':AQUA_SPECIES[Math.max(0,Math.min(AQUA_SPECIES.length-1,f.species|0))];
  const sprite=aquaSprites[species];
  ctx.save(); ctx.translate(f.x,f.y+bob); ctx.rotate(roll); ctx.scale(dir*(1+swim),1-swim*.45);
  if(sprite?.complete && sprite.naturalWidth) {
    const w=s*(f.boss?2.8:2.75), h=w/1.45; // l'image fait 1,45 de large pour 1 de haut ; sa largeur visible reste proche de la zone de tir (rayon 1,05 s)
    if(f.boss){ctx.shadowColor='rgba(43,177,255,.75)';ctx.shadowBlur=14;}
    const sheet = species==='clownfish' && !f.boss ? aquaSheets.clownfish : null;
    if(sheet?.complete && sheet.naturalWidth){ // 8 images en boucle, décalées par poisson
      const fr=Math.floor(time*10+f.phase*8)%8, fw=sheet.naturalWidth/4, fh=sheet.naturalHeight/2;
      ctx.drawImage(sheet,(fr%4)*fw,Math.floor(fr/4)*fh,fw,fh,-w/2,-h/2,w,h);
    } else ctx.drawImage(sprite,-w/2,-h/2,w,h);
    if(!f.boss){ // reflet mobile
      ctx.globalAlpha=.22+(Math.sin(phase*2)+1)*.08; ctx.fillStyle='#c8fbff';
      ctx.beginPath(); ctx.ellipse(-w*.12,-h*.2,w*.16,h*.055,-.18,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1;
    }
  } else {
    const grad=ctx.createLinearGradient(-s,-s/2,s,s/2); grad.addColorStop(0,`hsl(${f.hue},95%,75%)`);grad.addColorStop(1,`hsl(${(f.hue+55)%360},85%,38%)`);
    ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,s,s*.58,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(-s*.72,0);ctx.lineTo(-s*1.35,-s*.55);ctx.lineTo(-s*1.3,s*.55);ctx.closePath();ctx.fill();
  }
  if(f.boss){ctx.strokeStyle=f.enraged?'#ff7777':'rgba(105,218,255,.9)';ctx.lineWidth=3;ctx.shadowBlur=0;ctx.beginPath();ctx.ellipse(0,0,s*1.3,s*.95,0,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
  if(f.gold){ctx.save();ctx.globalCompositeOperation='lighter';const gl=.35+Math.sin(time*7+f.phase*6)*.15;const gg=ctx.createRadialGradient(f.x,f.y,s*.3,f.x,f.y,s*1.7);gg.addColorStop(0,`rgba(255,214,70,${gl})`);gg.addColorStop(1,'rgba(255,214,70,0)');ctx.fillStyle=gg;ctx.beginPath();ctx.arc(f.x,f.y,s*1.7,0,Math.PI*2);ctx.fill();ctx.restore();ctx.save();ctx.fillStyle='#ffe27a';ctx.font='900 14px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#6b4500';ctx.strokeText('DORÉ ×3',f.x,f.y-s*1.05-8);ctx.fillText('DORÉ ×3',f.x,f.y-s*1.05-8);ctx.textAlign='left';ctx.restore();}
  if(f.armor){ctx.save();ctx.strokeStyle='rgba(190,205,225,.9)';ctx.lineWidth=4;ctx.setLineDash([14,6]);ctx.lineDashOffset=-time*18;ctx.beginPath();ctx.ellipse(f.x,f.y,s*1.45,s*.95,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#dfe8f5';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText('BLINDÉ · gros pistolet',f.x,f.y-s*1.05-8);ctx.textAlign='left';ctx.restore();}
  if(f.tough){ctx.save();ctx.strokeStyle=`rgba(255,70,50,${.55+Math.sin(time*6+f.phase*6)*.25})`;ctx.lineWidth=3;ctx.shadowColor='#ff2a1a';ctx.shadowBlur=12;ctx.beginPath();ctx.ellipse(f.x,f.y,s*1.45,s*.95,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#ffb0a0';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText('TÊTU',f.x,f.y-s*1.05-8);ctx.textAlign='left';ctx.restore();}
  if(f.boss&&showBossLabel){ctx.fillStyle='#e9faff';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.shadowColor='#159cff';ctx.shadowBlur=12;ctx.fillText(f.enraged?T('BALEINE EN COLÈRE','ANGRY WHALE'):T('BALEINE GÉANTE','GIANT WHALE'),f.x,f.y-s*1.2);ctx.shadowBlur=0;ctx.textAlign='left';}
  if(f.hp<f.maxHp||f.boss){const bw=f.size*1.8,bh=f.boss?7:5,x=f.x-bw/2,y=f.y-f.size*(f.boss?1.08:.98);ctx.fillStyle='rgba(0,0,0,.62)';ctx.fillRect(x,y,bw,bh);ctx.fillStyle=f.boss?'#ffb84a':'#68f4ba';ctx.fillRect(x,y,bw*Math.max(0,f.hp/f.maxHp),bh);}
}
const LAUNCHER_X = W / 2, LAUNCHER_Y = H + 12;
const GUN_LEN = [64, 70, 78, 86];        // longueur du canon par pistolet (courts : ils ne cachent plus l'écran)
const GUN_BODY = [38, 44, 51, 58];        // épaisseur
const BULLET_R = [8, 11.5, 16, 22];        // la balle grossit avec le pistolet
const barrelLen = (g = 0) => GUN_LEN[g];
const ANG_MIN = -Math.PI * 0.94, ANG_MAX = -Math.PI * 0.06; // le canon ne pointe jamais vers le bas
const angleTo = (p) => Math.min(ANG_MAX, Math.max(ANG_MIN, Math.atan2(p.y - LAUNCHER_Y, p.x - LAUNCHER_X)));
function barrelTip(angle, g = 0) {
  return { x: LAUNCHER_X + Math.cos(angle) * barrelLen(g), y: LAUNCHER_Y + Math.sin(angle) * barrelLen(g) };
}
// Le tireur : un plongeur à côté du pistolet, dont les bras tiennent la crosse. Purement décoratif.
function drawShooter(ctx, aim, time, recoil) {
  const cx = W / 2 + 92, cy = H - 6, look = Math.max(-1, Math.min(1, (aim.x - cx) / 400));
  ctx.save(); ctx.translate(W / 2, H); ctx.scale(1.3, 1.3); ctx.translate(-W / 2, -H);
  ctx.fillStyle = '#e7b84c'; ctx.beginPath(); rrect(ctx, cx + 20, cy - 62, 22, 70, 9); ctx.fill();            // bouteille
  ctx.fillStyle = '#0a3a66'; ctx.beginPath(); rrect(ctx, cx - 32, cy - 40, 64, 64, 20); ctx.fill();            // torse
  ctx.strokeStyle = '#28cfff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#0a3a66'; ctx.lineWidth = 15; ctx.lineCap = 'round';                                      // bras vers la crosse
  ctx.beginPath(); ctx.moveTo(cx - 20, cy - 16); ctx.lineTo(W / 2 + 26 + Math.max(0, recoil) * -6, H - 12 + Math.max(0, recoil) * 6); ctx.stroke();
  ctx.fillStyle = '#e8b98e'; ctx.beginPath(); ctx.arc(W / 2 + 26, H - 12 + Math.max(0, recoil) * 6, 8, 0, Math.PI * 2); ctx.fill(); // main
  ctx.fillStyle = '#0d4a82'; ctx.beginPath(); ctx.arc(cx, cy - 62, 27, 0, Math.PI * 2); ctx.fill();            // casque
  ctx.strokeStyle = '#f6bd45'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#7fe9ff'; ctx.beginPath(); ctx.ellipse(cx + look * 6, cy - 62, 17, 13, 0, 0, Math.PI * 2); ctx.fill(); // visière
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(cx + look * 6 - 5, cy - 67, 6, 3, -.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// Pistolets : bois café, laiton, ornements qui s'enrichissent avec la puissance. Chaque pistolet est dessiné UNE fois
// dans un canvas (plus rapide qu'à chaque image), pointé vers le haut, pivot en bas au centre.
const gunCache = [];
const GUN_SCALE = 2, GUN_PW = 160, GUN_PH = 190, GUN_PIVOT = 150; // taille du canvas et position du pivot (px de jeu)
function buildGun(g) {
  const c = document.createElement('canvas'); c.width = GUN_PW * GUN_SCALE; c.height = GUN_PH * GUN_SCALE;
  const x = c.getContext('2d'); x.scale(GUN_SCALE, GUN_SCALE); x.translate(GUN_PW / 2, GUN_PIVOT);
  const len = GUN_LEN[g], bw = GUN_BODY[g], hw = bw / 2;
  const wood = x.createLinearGradient(-hw, 0, hw, 0); wood.addColorStop(0, '#8a5a36'); wood.addColorStop(0.3, '#6b3f22'); wood.addColorStop(0.7, '#4a2812'); wood.addColorStop(1, '#2c160a');
  const brass = x.createLinearGradient(-hw, 0, hw, 0); brass.addColorStop(0, '#fbe08a'); brass.addColorStop(0.5, '#c8923a'); brass.addColorStop(1, '#7a5518');
  // canon (légèrement effilé)
  x.fillStyle = wood; x.beginPath(); x.moveTo(-hw, -8); x.lineTo(-hw + 2, -len); x.lineTo(hw - 2, -len); x.lineTo(hw, -8); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.2; x.stroke();
  x.fillStyle = 'rgba(255,220,170,.22)'; x.fillRect(-hw + 3, -len + 6, 3, len - 22); // reflet du bois
  // bagues de laiton
  x.fillStyle = brass; [-30, -len * 0.55].forEach((y) => { x.fillRect(-hw - 1.5, y, bw + 3, 5); });
  // bouche
  x.fillStyle = brass; x.beginPath(); x.moveTo(-hw + 1, -len + 9); x.lineTo(-hw + 3, -len - 4); x.lineTo(hw - 3, -len - 4); x.lineTo(hw - 1, -len + 9); x.closePath(); x.fill();
  x.fillStyle = '#140a04'; x.beginPath(); x.ellipse(0, -len - 4, hw - 5, 2.6, 0, 0, Math.PI * 2); x.fill();
  // ornements par pistolet
  if (g >= 1) { x.fillStyle = brass; x.beginPath(); rrect(x, hw + 2, -len * 0.62, 7, len * 0.34, 3); x.fill(); x.fillStyle = '#2a1608'; x.beginPath(); x.arc(hw + 5.5, -len * 0.62, 3, 0, 7); x.fill(); } // lunette
  if (g >= 2) { x.fillStyle = '#3a1f0e'; x.beginPath(); rrect(x, -hw - 9, -len * 0.5, 8, len * 0.3, 3); x.fill(); x.strokeStyle = '#d9a441'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = '#ffb347'; x.fillRect(-2, -len * 0.45, 4, len * 0.25); } // chargeur + fente de braise
  if (g >= 3) { x.fillStyle = brass; x.beginPath(); x.moveTo(-hw - 6, -len + 4); x.lineTo(-hw - 2, -len + 24); x.lineTo(-hw + 1, -len + 4); x.closePath(); x.fill(); x.beginPath(); x.moveTo(hw + 6, -len + 4); x.lineTo(hw + 2, -len + 24); x.lineTo(hw - 1, -len + 4); x.closePath(); x.fill(); x.fillStyle = '#ff7a2a'; x.beginPath(); x.arc(0, -len * 0.35, 4.5, 0, 7); x.fill(); x.strokeStyle = '#ffe9a8'; x.lineWidth = 1.5; x.stroke(); }
  // culasse / socle
  const base = x.createRadialGradient(-6, 10, 2, 0, 14, 30); base.addColorStop(0, '#8a5a36'); base.addColorStop(1, '#2c160a');
  x.fillStyle = base; x.beginPath(); x.arc(0, 14, bw * 0.95 + 4, Math.PI, 0); x.lineTo(bw * 0.95 + 4, 40); x.lineTo(-bw * 0.95 - 4, 40); x.closePath(); x.fill();
  x.strokeStyle = brass; x.lineWidth = 3; x.beginPath(); x.arc(0, 14, bw * 0.95 + 4, Math.PI, 0); x.stroke();
  x.fillStyle = brass; x.beginPath(); x.arc(0, 14, 5, 0, 7); x.fill();
  return c;
}
function drawHarpoonLauncher(ctx, angleRad, time, fired = false, recoil = 0, gun = 0) {
  const sprite = gunCache[gun] || (gunCache[gun] = buildGun(gun));
  ctx.save(); ctx.translate(LAUNCHER_X, LAUNCHER_Y); ctx.rotate(angleRad + Math.PI / 2); ctx.translate(0, Math.max(0, recoil) * 11); // recul
  if (gun >= 3) { ctx.globalAlpha = 0.25 + Math.max(0, recoil) * 0.4; ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(0, -GUN_LEN[3] * 0.35, 16, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.drawImage(sprite, -GUN_PW / 2, -GUN_PIVOT, GUN_PW, GUN_PH); ctx.restore();
}

// ---------- Interface du jeu : panneaux bleu nuit à liseré, logo AQUA HUNT, barre d'armes ----------
function hudPanel(ctx, x, y, w, h, gold) {
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2a43a0'); g.addColorStop(1, '#0f1d5a');
  ctx.save(); ctx.shadowColor = 'rgba(0,0,20,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = g; ctx.beginPath(); rrect(ctx, x, y, w, h, 13); ctx.fill(); ctx.restore();
  ctx.strokeStyle = gold ? '#f5c542' : '#5c86ff'; ctx.lineWidth = 2; ctx.beginPath(); rrect(ctx, x, y, w, h, 13); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 13, y + 3); ctx.lineTo(x + w - 13, y + 3); ctx.stroke();
}
function hudCrown(ctx, x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = '#ffc83a'; ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(1, 6); ctx.lineTo(6, 10); ctx.lineTo(12, 1); ctx.lineTo(18, 10); ctx.lineTo(23, 6); ctx.lineTo(20, 20); ctx.lineTo(4, 20); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
function hudCoin(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); g.addColorStop(0, '#fff3a0'); g.addColorStop(.6, '#ffc425'); g.addColorStop(1, '#c98400');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#a35f00'; ctx.font = `900 ${r * 1.1}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('$', x, y + r * .38);
}
function hudLogo(ctx) {
  ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.font = 'italic 900 42px Impact, "Arial Black", system-ui'; ctx.lineWidth = 8; ctx.strokeStyle = '#06226e'; ctx.strokeText('AQUA', W / 2 - 4, 40);
  let g = ctx.createLinearGradient(0, 12, 0, 42); g.addColorStop(0, '#f2feff'); g.addColorStop(1, '#2aa0ff'); ctx.fillStyle = g; ctx.fillText('AQUA', W / 2 - 4, 40);
  ctx.font = 'italic 900 48px Impact, "Arial Black", system-ui'; ctx.lineWidth = 9; ctx.strokeStyle = '#5c1c00'; ctx.strokeText('HUNT', W / 2 + 2, 84);
  g = ctx.createLinearGradient(0, 46, 0, 84); g.addColorStop(0, '#fffbc0'); g.addColorStop(.5, '#ffc83a'); g.addColorStop(1, '#ff7a0e'); ctx.fillStyle = g; ctx.fillText('HUNT', W / 2 + 2, 84);
  ctx.restore();
}
function hudWeapon(ctx, cx, cy, k, on) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4); ctx.lineCap = 'round';
  if (on) { ctx.shadowColor = '#5ee6ff'; ctx.shadowBlur = 10; }
  ctx.strokeStyle = on ? '#ffd25a' : '#c9a24a'; ctx.lineWidth = 4 + k * 0.7; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(10, 0); ctx.stroke();
  ctx.fillStyle = on ? '#eef6ff' : '#9fb6d6'; ctx.beginPath(); ctx.moveTo(21 + k, 0); ctx.lineTo(8, -6 - k); ctx.lineTo(11, 0); ctx.lineTo(8, 6 + k); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,230,255,.9)'; ctx.lineWidth = 2; for (let i = 0; i <= k; i++) { ctx.beginPath(); ctx.moveTo(-15 - i * 3, -3 - i); ctx.lineTo(-22 - i * 3, -5 - i * 1.5); ctx.moveTo(-15 - i * 3, 3 + i); ctx.lineTo(-22 - i * 3, 5 + i * 1.5); ctx.stroke(); }
  ctx.restore();
}
// Trophée : cadre doré avec des rayons de lumière qui tournent doucement (pas de flash ni de tremblement)
function drawTrophy(ctx, t) {
  if (!t) return;
  const k = Math.min(1, t.age / 0.4), out = t.age > 2.8 ? Math.max(0, 1 - (t.age - 2.8) / 0.6) : 1, a = k * out, cx = W / 2, cy = H / 2 - 20;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
  for (let i = 0; i < 14; i++) { ctx.save(); ctx.rotate(t.age * 0.35 + (i * Math.PI * 2) / 14); const g = ctx.createLinearGradient(0, 0, 0, -190); g.addColorStop(0, 'rgba(255,220,110,.5)'); g.addColorStop(1, 'rgba(255,220,110,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(0, -190); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = 'rgba(8,20,48,.78)'; ctx.beginPath(); ctx.arc(0, 0, 105, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '80px system-ui'; ctx.fillText('🏆', 0, -10);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 20px "Arial Black", system-ui'; ctx.fillText(`${T('TROPHÉE','TROPHY')} ${t.n}`, 0, 55); ctx.font = 'bold 13px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(T('Félicitations !','Congratulations!'), 0, 78);
  ctx.restore(); ctx.textBaseline = 'alphabetic';
}
function drawHud(ctx, s, sim, hk) {
  const gun = WEAPONS[s.gun], shownCoins = Math.max(0, sim.budget), broke = sim.budget < gun.cost;
  const cfg = levelConfig(sim.level), el = Math.floor(sim.tick / 60), clock = `${Math.floor(el / 60)}:${String(el % 60).padStart(2, '0')}`;
  ctx.textBaseline = 'alphabetic';
  // en haut à gauche : marque + niveau / objectif / progression / temps
  ctx.save(); ctx.scale(hk, hk);
  hudPanel(ctx, 10, 10, 168, 34, true); hudCrown(ctx, 20, 17, 0.8);
  ctx.textAlign = 'left'; ctx.font = '900 18px "Arial Black", system-ui'; ctx.fillStyle = '#ffe9a8'; ctx.fillText('ORQIVANA', 48, 33);
  hudPanel(ctx, 10, 52, 200, 80, false);
  ctx.fillStyle = '#ffd86b'; ctx.font = '900 16px system-ui'; ctx.fillText(`Niveau : ${sim.level}`, 22, 73);
  ctx.fillStyle = '#a9dff3'; ctx.textAlign = 'right'; ctx.font = 'bold 12px system-ui'; ctx.fillText(clock, 198, 73);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '12px system-ui'; ctx.fillStyle = sim.objective ? '#7dffb8' : '#fff'; ctx.fillText(sim.objective ? T('✅ Objectif atteint · continue ou quitte','✅ Goal reached · keep going or quit') : `${T('Objectif','Goal')} : 🐠 ${Math.min(sim.captured, cfg.target)}/${cfg.target}${cfg.boss ? ' + 🐋' : T(' poissons',' fish')}`, 22, 90);
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(22, 98, 176, 8);
  ctx.fillStyle = '#4ff0a8'; ctx.fillRect(22, 98, 176 * Math.min(1, sim.captured / cfg.target), 8);
  { const shown = Math.max(0, sim.score - (s.pend || 0)), pl2 = s.pulse || 0, nextT = trophyAt(sim.trophies + 1), prevT = sim.trophies ? trophyAt(sim.trophies) : 0;
    ctx.fillStyle = '#ffd23a'; ctx.font = `bold ${12 + Math.round(pl2 * 2)}px system-ui`; ctx.fillText(`${T('Points','Points')} : ${shown} · 🏆 ${sim.trophies}`, 22, 121);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(22, 126, 176, 4); ctx.fillStyle = '#ffd23a'; ctx.fillRect(22, 126, 176 * Math.max(0, Math.min(1, (shown - prevT) / (nextT - prevT))), 4); }
  ctx.restore();
  // logo (grand écran)
  if (hk <= 1.2) hudLogo(ctx);
  // en haut à droite : pièces, munitions, baleine
  ctx.save(); ctx.translate(W, 0); ctx.scale(hk, hk);
  const pl = 0;
  ctx.save(); ctx.translate(-93, 27); ctx.scale(1 + pl * 0.12, 1 + pl * 0.12); ctx.translate(93, -27);
  if (pl > 0) { ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 18 * pl; }
  hudPanel(ctx, -176, 10, 166, 34, pl > 0.1); hudCoin(ctx, -156, 27, 11);
  ctx.textAlign = 'left'; ctx.fillStyle = broke ? '#ff9a9a' : '#fff'; ctx.font = '900 17px "Arial Black", system-ui'; ctx.fillText(String(Math.round(shownCoins)), -138, 33);
  { const w = ctx.measureText(String(Math.round(shownCoins))).width; ctx.font = 'bold 10px system-ui'; ctx.fillStyle = '#a9dff3'; ctx.fillText('QIVA', -138 + w + 6, 32); }
  ctx.restore();
  hudPanel(ctx, -176, 52, 166, 34, false);
  ctx.textAlign = 'left'; ctx.fillStyle = '#a9dff3'; ctx.font = 'bold 11px system-ui'; ctx.fillText(T('1 TIR =','1 SHOT ='), -166, 74);
  ctx.textAlign = 'right'; ctx.fillStyle = broke ? '#ff9a9a' : '#8fffd1'; ctx.font = '900 18px "Arial Black", system-ui'; ctx.fillText(`${gun.cost} QIVA`, -20, 75);
  const boss = sim.fish.find((f) => f.boss);
  if (boss) {
    const pct = Math.max(0, boss.hp / boss.maxHp);
    hudPanel(ctx, -250, 94, 240, 48, false);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffe3e3'; ctx.font = 'bold 13px system-ui'; ctx.fillText(`❤️ ${boss.enraged ? T('Baleine en colère','Angry whale') : T('Baleine Géante','Giant whale')}`, -240, 113);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui'; ctx.fillText(`${Math.round(pct * 100)}%`, -20, 113);
    ctx.fillStyle = '#2a0a1a'; ctx.beginPath(); rrect(ctx, -240, 120, 220, 12, 6); ctx.fill();
    const bg = ctx.createLinearGradient(0, 120, 0, 132); bg.addColorStop(0, boss.enraged ? '#ff9a9a' : '#ff6a6a'); bg.addColorStop(1, '#c80d1c');
    ctx.fillStyle = bg; ctx.beginPath(); rrect(ctx, -240, 120, Math.max(8, 220 * pct), 12, 6); ctx.fill();
    ctx.strokeStyle = '#ffb3b3'; ctx.lineWidth = 1.5; ctx.beginPath(); rrect(ctx, -240, 120, 220, 12, 6); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '10px system-ui'; ctx.fillText(`${T('sort dans','leaves in')} ${Math.max(0, Math.ceil(((boss.vx > 0 ? W + boss.size - boss.x : boss.x + boss.size)) / Math.abs(boss.vx)))} s · ${T('un seul passage','one pass only')}`, -240, 140);
  }
  ctx.restore();
  // en bas à gauche : barre d'armes (équipée en or, plus fortes en grisé)
  ctx.save(); ctx.translate(0, H); ctx.scale(hk, hk);
  WEAPONS.forEach((wp, k) => {
    const x = 10 + k * 66, y = -78, on = k === s.gun, locked = k > sim.weapon;
    const g = ctx.createLinearGradient(0, y, 0, y + 68); g.addColorStop(0, on ? '#2450c8' : '#1d3a9c'); g.addColorStop(1, '#0a1650');
    ctx.save(); if (on) { ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 14; }
    ctx.fillStyle = g; ctx.beginPath(); rrect(ctx, x, y, 60, 68, 12); ctx.fill(); ctx.restore();
    ctx.strokeStyle = on ? '#ffd23a' : '#3f66d8'; ctx.lineWidth = on ? 3 : 2; ctx.beginPath(); rrect(ctx, x, y, 60, 68, 12); ctx.stroke();
    ctx.globalAlpha = locked ? 0.4 : 1; hudWeapon(ctx, x + 30, y + 27, k, on); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui'; ctx.fillText(gunName(k), x + 30, y + 54);
    ctx.fillStyle = locked ? '#8fa0c8' : '#ffd86b'; ctx.font = 'bold 10px system-ui'; ctx.fillText(locked ? '🔒' : `${wp.cost} 🪙`, x + 30, y + 65);
  });
  ctx.restore();
}

export default function AquaHunt({ token, onExit, onProgress }) {
  useLang();
  const canvasRef = useRef(null), msgRef = useRef(null), wrapRef = useRef(null);
  const g = useRef(null);
  // tout l'état de jeu rapide vit ici, pas dans React
  const [screen, setScreen] = useState('loading'); // loading | menu | playing | paused | sending | result | error
  const [info, setInfo] = useState(null);          // /api/aqua/state
  const [level, setLevel] = useState(1);
  const [shop, setShop] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(() => { try { return localStorage.getItem('aq_sound2') !== '0'; } catch { return true; } });
  const [pct, setPct] = useState(0);
  const [coinShop, setCoinShop] = useState(false);
  const [bootOut, setBootOut] = useState(false);
  const playStake = () => { const c = Math.floor(info?.coins || 0); return Math.max(1, Math.min(c > 0 ? c : 1000, info?.maxStake ?? 10000)); }; // tout le solde de QIVA ; le QIVA non tiré est rendu
  const [tip, setTip] = useState(0);
  const soundRef = useRef(true);
  const [portrait, setPortrait] = useState(false);
  const [fill, setFill] = useState(true);
  const rotRef = useRef(false);
  rotRef.current = portrait;
  useEffect(() => {
    const f = () => { const por = window.innerHeight > window.innerWidth; setPortrait(por); const a = por ? window.innerHeight / window.innerWidth : window.innerWidth / window.innerHeight; setFill(a >= 1.55 && a <= 2.7); };
    f(); window.addEventListener('resize', f); window.addEventListener('orientationchange', f);
    return () => { window.removeEventListener('resize', f); window.removeEventListener('orientationchange', f); };
  }, []);
  // Plein écran + paysage sur téléphone (doit partir d'un geste du joueur). Sinon le CSS tourne le jeu de 90°.
  const enterFull = () => {
    try {
      if (!window.matchMedia('(pointer: coarse)').matches) return;
      const el = document.documentElement;
      if (document.fullscreenElement || !el.requestFullscreen) return;
      Promise.resolve(el.requestFullscreen()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    } catch { /* facultatif */ }
  };
  useEffect(() => () => { try { if (document.fullscreenElement) document.exitFullscreen(); window.screen.orientation?.unlock?.(); } catch { /* facultatif */ } }, []);
  const audioRef = useRef(null);
  soundRef.current = sound;
  const ensureAudio = () => { if (!audioRef.current) audioRef.current = makeAudio(); return audioRef.current; };
  useEffect(() => { if (screen !== 'boot') return undefined; setTip(0); const id = setInterval(() => setTip((t) => t + 1), 2300); return () => clearInterval(id); }, [screen]);
  useEffect(() => { // chaque toucher/clic réveille le son s'il a été bloqué
    const wake = () => { try { audioRef.current?.unlock(); } catch { /* facultatif */ } };
    const ev = ['pointerdown', 'touchend', 'click', 'keydown'];
    ev.forEach((e) => document.addEventListener(e, wake, { passive: true }));
    return () => ev.forEach((e) => document.removeEventListener(e, wake));
  }, []);
  const toggleSound = (on) => { setSound(on); try { localStorage.setItem('aq_sound2', on ? '1' : '0'); } catch { /* facultatif */ } };
  // La musique suit l'écran : elle joue pendant le chargement et la partie, se coupe au menu, au résultat et au son coupé.
  useEffect(() => {
    const want = sound && (screen === 'boot' || screen === 'menu' || screen === 'playing' || screen === 'paused' || screen === 'sending');
    const track = screen === 'boot' || screen === 'menu' ? 'immersive' : (g.current?.whaleOn ? 'epic' : 'electro');
    try { if (want) { const a = ensureAudio(); a?.setOn(true); a?.startMusic(track); } else { audioRef.current?.stopMusic(); if (!sound) audioRef.current?.setOn(false); } } catch (e) { console.warn('audio', e); }
  }, [sound, screen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const vis = () => { if (document.hidden) audioRef.current?.suspend(); else if (soundRef.current) audioRef.current?.resume(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); try { audioRef.current?.stopMusic(); audioRef.current?.ctx.close(); } catch { /* facultatif */ } };
  }, []);

  const say = (t) => { if (msgRef.current) msgRef.current.textContent = t; };
  const sfx = (kind, arg) => { if (!soundRef.current) return; try { audioRef.current?.[kind]?.(arg); } catch { /* le son est facultatif */ } };

  useEffect(() => { loadSprites(); }, []);

  const loadState = useCallback(async () => {
    setScreen('loading'); setError('');
    try {
      const d = await api('/api/aqua/state', { token });
      setInfo(d); setLevel((l) => Math.min(l, d.maxLevel)); setScreen('menu');
    } catch (e) { setError(e.message); setScreen('error'); }
  }, [token]);
  useEffect(() => { loadState(); }, [loadState]);

  // Envoi du résultat : on garde la charge utile pour pouvoir réessayer sans perdre la partie
  const finish = useCallback(async (payload) => {
    setScreen('sending'); setError('');
    try {
      const d = await api(`/api/aqua/sessions/${payload.sessionId}/finish`, { method: 'POST', token, body: { shots: payload.shots, endTick: payload.endTick } });
      g.current = null; setResult(d); setScreen('result');
      setInfo((i) => (i ? { ...i, coins: d.wallet.coins, weapon: d.wallet.weapon, maxLevel: d.wallet.maxLevel } : i));
      onProgress?.();
    } catch (e) { g.current = { ...(g.current || {}), pending: payload }; setError(e.message); setScreen('error'); }
  }, [token, onProgress]);

  const start = async () => {
    if (busy) return;
    enterFull();
    if (sound) { const a = ensureAudio(); a?.setOn(true); a?.startMusic('electro'); } // le geste du joueur débloque le son
    setBusy(true); setError('');
    let timer = 0;
    try {
      setPct(0); setBootOut(false); setScreen('boot');
      // Chargement volontairement LENT et fluide : au moins ~7 s, la barre suit une courbe douce et ne dépasse jamais le vrai chargement
      const T0 = performance.now(), DUR = 7000;
      let cap = 0, shown = 0;
      const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, x)) / 2;
      timer = setInterval(() => {
        const wanted = Math.min(cap, ease((performance.now() - T0) / DUR) * 100);
        shown += (wanted - shown) * 0.14; if (cap >= 100 && wanted >= 99.9) shown = 100;
        setPct(Math.min(100, shown));
      }, 40);
      const s = await api('/api/aqua/sessions', { method: 'POST', token, body: { level, stake: playStake() } });
      cap = 18;
      await waitAssets((f) => { cap = Math.max(cap, 18 + f * 78); });
      const sim = createSim({ seed: s.seed, level: s.level, weapon: s.weapon, budget: s.budget });
      g.current = { lock: null, aim: { x: W / 2, y: H / 2 }, sessionId: s.sessionId, gun: s.weapon, pend: 0, pulse: 0, coins: [], fx: [], floats: [], hk: 1, hk2: 0, sim, shots: [], pending: null, particles: [], rings: [], projectiles: [], recoil: 0, muzzle: 0, muzzlePos: null, acc: 0, last: 0, pointer: { x: W / 2, y: H / 2 }, paused: false, done: false };
      cap = 100;
      await new Promise((r) => { const w = setInterval(() => { if (shown >= 99.9) { clearInterval(w); r(); } }, 60); });
      setBootOut(true); await new Promise((r) => setTimeout(r, 700)); // fondu de sortie doux
      setInfo((i) => (i ? { ...i, coins: s.coins } : i));
      setScreen('playing');
    } catch (e) { setError(e.message); if (e.code === 'not_enough_coins') loadState(); else setScreen('menu'); }
    finally { clearInterval(timer); setBusy(false); }
  };

  const refill = async () => {
    setBusy(true); setError('');
    try {
      const d = await api('/api/aqua/refill', { method: 'POST', token, body: {} });
      setInfo((i) => (i ? { ...i, coins: d.coins } : i));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const buy = async (id) => {
    setBusy(true); setError('');
    try {
      const d = await api('/api/aqua/shop/weapon', { method: 'POST', token, body: { weapon: id } });
      setInfo((i) => ({ ...i, coins: d.coins, weapon: d.weapon })); setShop(false);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const endNow = () => { // quitter la partie en cours : le serveur rejoue ce qui a été joué
    const s = g.current; if (!s || s.done) return;
    s.done = true; finish({ sessionId: s.sessionId, shots: s.shots, endTick: s.sim.tick });
  };

  // Boucle de jeu : pas fixe de 1/60 s, dessin à chaque image
  useEffect(() => {
    if (screen !== 'playing') return undefined;
    const canvas = canvasRef.current, ctx = canvas.getContext('2d');
    const s = g.current; let raf = 0;
    s.paused = false; s.last = 0;
    say(T('Touche un poisson pour le viser, puis appuie sur TIR.','Touch a fish to aim, then press FIRE.'));

    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      // portrait : le jeu est tourné de 90° (sens horaire), les axes sont échangés
      const u = rotRef.current ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      const v = rotRef.current ? (r.right - e.clientX) / r.width : (e.clientY - r.top) / r.height;
      return { x: Math.round(Math.min(W, Math.max(0, u * W))), y: Math.round(Math.min(H, Math.max(0, v * H))) };
    };
    const fishAt = (p) => {
      let best = null, bd = Infinity;
      for (const f of s.sim.fish) {
        if (f.x < 0 || f.x > W) continue;
        const d = Math.hypot(f.x - p.x, f.y - p.y);
        if (d < f.size * 1.5 && d < bd) { best = f; bd = d; }
      }
      return best;
    };
    // Point visé : le poisson verrouillé (le pistolet le suit), sinon le viseur
    const aimPoint = () => {
      const f = s.lock != null ? s.sim.fish.find((q) => q.id === s.lock) : null;
      if (!f || f.x < 0 || f.x > W) { s.lock = null; return s.pointer; }
      return { x: Math.round(Math.min(W, Math.max(0, f.x))), y: Math.round(Math.min(H, Math.max(0, f.y))) };
    };
    const FIRE = { x: W / 2 + 175, y: H - 52, r: 46 }; // bouton TIR, à droite du canon
    const SWITCH = { x: W / 2 + 272, y: H - 46, r: 36 }; // bouton CHANGER DE PISTOLET, juste à côté du bouton TIR
    const QUICK = (k) => ({ x: W - 50, y: H - 62 - k * 78, r: 33 }); // barre de choix rapide : un seul toucher pour changer de pistolet (pouce droit)
    const quickAt = (p) => { for (let k = 0; k < WEAPONS.length; k++) { const q = QUICK(k); if (Math.hypot(p.x - q.x, p.y - q.y) <= q.r + 10) return k; } return -1; };
    s.QUICK = QUICK;
    const inSwitch = (p) => Math.hypot(p.x - SWITCH.x, p.y - SWITCH.y) <= SWITCH.r + 12;
    const inFire = (p) => Math.hypot(p.x - FIRE.x, p.y - FIRE.y) <= FIRE.r + 14;
    const tryFire = () => {
      const sim = s.sim;
      if (s.paused || sim.status !== 'playing') return;
      const lastT = Math.max(sim.lastShotTick, s.lastQueuedTick ?? -1e9); // inclut les tirs déjà en file d'attente (pas encore joués)
      if (sim.tick - lastT < MIN_SHOT_GAP) return; // même règle que le serveur
      const gun = WEAPONS[s.gun];
      if (sim.budget < gun.cost) { say(T('Pas assez de QIVA pour ce pistolet : choisis-en un moins cher.','Not enough QIVA for this gun: pick a cheaper one.')); s.fireHeld = false; return; } // jamais envoyé : le serveur le refuserait
      const p = aimPoint();
      const shot = { t: sim.tick, x: p.x, y: p.y, w: s.gun };
      s.shots.push(shot); s.queue = (s.queue || []).concat(shot); s.lastQueuedTick = sim.tick;
      // effets décoratifs : ils n'influencent ni la simulation ni les tirs envoyés au serveur
      const tip = barrelTip(s.ang, s.gun);
      s.projectiles.push({ x: tip.x, y: tip.y, tx: p.x, ty: p.y, age: 0, life: 0.1 + s.gun * 0.005, w: s.gun });
      s.recoil = 1; s.muzzle = 0.12; s.muzzlePos = tip; s.muzzleG = s.gun;
      // pas de secousse d'écran : le recul du canon et le flash suffisent (la secousse faisait vibrer le jeu)
      sfx('shot', s.gun); // le son part tout de suite, pas au pas de simulation suivant
      burstFire(tip.x, tip.y, 0.5 + s.gun * 0.25); // flammes à la bouche du pistolet
    };
    const pickGun = (k) => {
      if (k > s.sim.weapon) { say(T('Pistolet verrouillé : achète-le dans l’atelier avec du QIVA.','Gun locked: buy it in the workshop with QIVA.')); return; }
      s.gun = k; say(`${gunName(k)} : ${WEAPONS[k].cost} QIVA ${T('par balle','per shot')}`);
    };
    const gunAt = (p) => { // icônes des pistolets en bas à gauche (même géométrie que le HUD)
      const hk = s.hk || 1;
      for (let k = 0; k < WEAPONS.length; k++) if (p.x >= (10 + k * 66) * hk && p.x <= (70 + k * 66) * hk && p.y >= H - 78 * hk && p.y <= H - 10 * hk) return k;
      return -1;
    };
    const cycleGun = () => { const n = s.sim.weapon + 1; if (n <= 1) { say(T('Un seul pistolet : achète-en d’autres dans l’atelier.','Only one gun: buy more in the workshop.')); return; } pickGun((s.gun + 1) % n); };
    s.tryFire = tryFire; s.fireId = null; s.FIRE = FIRE; s.SWITCH = SWITCH;
    const onDown = (e) => {
      e.preventDefault();
      const p = toGame(e);
      if (inFire(p)) { s.fireId = e.pointerId; s.fireHeld = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* facultatif */ } tryFire(); return; }
      if (inSwitch(p)) { cycleGun(); return; }
      const qk = quickAt(p); if (qk >= 0) { pickGun(qk); return; }
      const gk = gunAt(p); if (gk >= 0) { pickGun(gk); return; }
      s.pointer = p;
      const hit = fishAt(p); if (hit) s.lock = hit.id; // toucher un poisson le verrouille : le canon le suit
    };
    const onMove = (e) => { if (e.pointerId === s.fireId) return; s.pointer = toGame(e); if (!s.paused) { const hit = fishAt(s.pointer); if (hit) s.lock = hit.id; } };
    const onUp = (e) => { if (e.pointerId === s.fireId) { s.fireId = null; s.fireHeld = false; } };
    const onKey = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); tryFire(); } else if (/^Digit[1-4]$/.test(e.code)) pickGun(Number(e.code.slice(5)) - 1); else if (e.code === 'KeyQ' || e.code === 'Tab') { e.preventDefault(); cycleGun(); } };
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    const onHide = () => { if (document.hidden) { s.paused = true; setScreen('paused'); } };
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    const noMenu = (e) => e.preventDefault(); canvas.addEventListener('contextmenu', noMenu);
    document.addEventListener('visibilitychange', onHide);

    // Feu à l'impact : particules additives (blanc jaune → orange → rouge) + étincelles
    const burstFire = (x, y, k) => {
      for (let i = 0; i < Math.round(9 * k); i++) { const a = rand(0, 6.283), v = rand(20, 120) * k; s.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(10, 50), life: 0, max: rand(0.35, 0.7), r: rand(7, 15) * Math.sqrt(k), kind: 'fire' }); }
      for (let i = 0; i < Math.round(6 * k); i++) { const a = rand(0, 6.283), v = rand(90, 240) * k; s.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rand(0.25, 0.5), r: rand(1.5, 3), kind: 'spark' }); }
      s.fx.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.22, r: 16 * k, kind: 'flash' });
      if (s.fx.length > 160) s.fx.splice(0, s.fx.length - 160);
    };
    // Pièces qui jaillissent du poisson puis volent vers le compteur ; le total n'augmente qu'à leur arrivée
    const burstCoins = (ev) => {
      const n = Math.min(28, Math.max(5, Math.round(4 + Math.sqrt(ev.value) * 1.4))), part = Math.floor(ev.value / n), rest = ev.value - part * n;
      for (let i = 0; i < n; i++) {
        const a = rand(0, 6.283), v = rand(60, 210), amt = part + (i === 0 ? rest : 0);
        s.coins.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, age: 0, delay: rand(0.35, 0.6), fly: rand(0.55, 0.85), amt, sx: 0, sy: 0, spin: rand(0, 6.28) });
      }
      s.pend += ev.value;
      s.floats.push({ x: ev.x, y: ev.y - 20, text: `+${ev.value}`, age: 0, big: !!ev.boss });
    };
    const handleEvents = (sim) => {
      for (const ev of sim.events) {
        if (ev.type === 'shot') { s.rings.push({ x: ev.x, y: ev.y, life: 0.18, blocked: ev.blocked }); if (ev.blocked) sfx('dry'); }
        else if (ev.type === 'hit') { burstFire(ev.x, ev.y, 1 + (ev.w || 0) * 0.35); sfx('hit', ev.w || 0); }
        else if (ev.type === 'trophy') { s.trophy = { n: ev.n, age: 0 }; say(T(`Trophée ${ev.n} ! Continue, le prochain est plus difficile.`,`Trophy ${ev.n}! Keep going, the next one is harder.`)); sfx('win'); }
        else if (ev.type === 'objective') { say(T('Objectif atteint ! Niveau suivant débloqué. Continue ou quitte quand tu veux.','Goal reached! Next level unlocked. Keep going or quit whenever you like.')); sfx('win'); }
      else if (ev.type === 'capture') { if (ev.gold) say(T('Poisson doré : bonus ×3 !','Golden fish: ×3 bonus!')); burstFire(ev.x, ev.y, 1.6 + Math.min(2.2, (ev.size || 40) / 70)); burstCoins(ev); say(ev.boss ? T('Baleine capturée ! Belle maîtrise !','Whale caught! Great skill!') : T(`Capture réussie : +${ev.value} points`,`Nice catch: +${ev.value} points`)); sfx('win'); }
        else if (ev.type === 'miss') say(T('Raté ! Anticipe la trajectoire du poisson.','Missed! Anticipate the fish’s path.'));
        else if (ev.type === 'blocked') say(T('Obstacle ! Trouve un angle de tir dégagé.','Obstacle! Find a clear angle.'));
        else if (ev.type === 'boss') { say(T('Une baleine approche : un seul passage, prends le gros pistolet !','A whale is coming: one pass only, take the big gun!')); s.banner = 3.2; try { navigator.vibrate?.([60, 40, 60]); } catch { /* facultatif */ } }
        else if (ev.type === 'phase') say(T('La baleine accélère !','The whale speeds up!'));
      }
      sim.events.length = 0;
    };

    const frame = (ts) => {
      const sim = s.sim;
      // résolution du canvas adaptée à la taille réelle à l'écran (net sur téléphone)
      if (!s.frameN || s.frameN % 30 === 0) {
        const res = Math.min([1.4, 1, 0.8][PERF.q], Math.max(0.5, (canvas.clientWidth || W) * (window.devicePixelRatio || 1) / W));
        const pw = Math.round(W * res);
        if (canvas.width !== pw) { canvas.width = pw; canvas.height = Math.round(H * res); }
        s.res = res;
      }
      { // fluidité : si la moyenne dépasse ~26 ms par image, on passe en mode plus léger (jamais l'inverse)
        const dtm = s.tPrev ? ts - s.tPrev : 0; s.tPrev = ts;
        if (dtm > 0 && dtm < 400 && !s.paused) { s.tSum = (s.tSum || 0) + dtm; s.tN = (s.tN || 0) + 1; }
        if (s.tN >= 50) { if (s.tSum / s.tN > 26 && PERF.q < 2) { PERF.q += 1; s.frameN = 0; } s.tSum = 0; s.tN = 0; }
        if (PERF.q >= 1 && !s.noShadow) { s.noShadow = true; try { Object.defineProperty(ctx, 'shadowBlur', { configurable: true, get: () => 0, set: () => {} }); } catch { /* facultatif */ } }
      }
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      if (s.ang === undefined) s.ang = angleTo(s.pointer);
      if (!s.paused && sim.status === 'playing') {
        const dt = Math.min(0.1, (ts - (s.last || ts)) / 1000); s.last = ts; s.acc += dt;
        let n = 0;
        while (s.acc >= TICK && n < 6 && sim.status === 'playing') {
          const q = s.queue || []; s.queue = [];
          step(sim, q); s.acc -= TICK; n += 1;
        }
        if (n === 6) s.acc = 0;
        handleEvents(sim);
        const dts = Math.min(0.05, dt);
        if (s.fx.length > (PERF.q ? 45 : 120)) s.fx.splice(0, s.fx.length - (PERF.q ? 45 : 120));
        s.fx = s.fx.filter((p) => (p.life += dts) < p.max); s.fx.forEach((p) => { p.x += p.vx * dts; p.y += p.vy * dts; if (p.kind === 'fire') p.vy -= 60 * dts; p.vx *= 1 - dts * 2.5; if (p.kind !== 'fire') p.vy += p.kind === 'spark' ? 300 * dts : 0; });
        { const hk = s.hk || 1, tx = 60 * hk, ty = 117 * hk;
          s.coins = s.coins.filter((c) => {
            c.age += dts;
            if (c.age < c.delay) { c.x += c.vx * dts; c.y += c.vy * dts; c.vx *= 1 - dts * 3; c.vy = c.vy * (1 - dts * 3) + 160 * dts; c.sx = c.x; c.sy = c.y; return true; }
            const t = Math.min(1, (c.age - c.delay) / c.fly), e = t * t * (3 - 2 * t);
            c.x = c.sx + (tx - c.sx) * e; c.y = c.sy + (ty - c.sy) * e - Math.sin(t * Math.PI) * 40;
            if (t >= 1) { s.pend = Math.max(0, s.pend - c.amt); s.pulse = 1; if (!s.lastChime || ts - s.lastChime > 70) { s.lastChime = ts; sfx('chime', c.spin | 0); } return false; }
            return true;
          });
          if (s.trophy && (s.trophy.age += dts) > 3.4) s.trophy = null;
          s.floats = s.floats.filter((f) => (f.age += dts) < 1.1); s.pulse = Math.max(0, (s.pulse || 0) - dts * 4); }
        s.rings = s.rings.filter((r) => (r.life -= dts) > 0);
        s.projectiles = s.projectiles.filter((q) => (q.age += dts) < q.life);
        s.recoil = Math.max(0, s.recoil - dts * 7); s.muzzle = Math.max(0, s.muzzle - dts);
      } else s.last = ts;

      const aim = aimPoint(); s.aim = aim;
      { // le canon tourne en douceur vers la cible (vitesse limitée : plus de tremblement)
        const dtf = Math.min(0.05, Math.max(0.001, (ts - (s.lastFrame || ts)) / 1000)); s.lastFrame = ts;
        let d = angleTo(aim) - s.ang; const maxStep = 5.5 * dtf; d = Math.max(-maxStep, Math.min(maxStep, d * Math.min(1, dtf * 14)));
        s.ang += d;
        if (s.fireHeld) tryFire();
      }
      { const wh = sim.fish.some((f) => f.boss); if (wh !== !!s.whaleOn) { s.whaleOn = wh; sfx('setTrack', wh ? 'epic' : 'electro'); if (wh) say(sim.weapon >= 2 ? T('🐋 Baleine ! Touche un gros pistolet à droite (3 ou 4)','🐋 Whale! Tap a big gun on the right (3 or 4)') : T('🐋 Baleine ! Change de pistolet à droite','🐋 Whale! Switch gun on the right')); } } // musique épique tant qu'une baleine est à l'écran
      ctx.save();
      drawBackground(ctx, sim.time, sim.level);
      drawWater(ctx, sim.time);
      sim.obstacles.forEach((o) => drawObstacle(ctx, o));
      drawHarpoonLauncher(ctx, s.ang, sim.time, false, s.recoil, s.gun);
      sim.fish.forEach((f) => drawFish(ctx, f, sim.time));
      s.rings.forEach((r) => { ctx.strokeStyle = r.blocked ? '#ff8a8a' : '#ffe58a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, 18 * (1 - r.life / 0.18), 0, Math.PI * 2); ctx.stroke(); });
      s.projectiles.forEach((q) => { // balle verte « glauque » : plus le pistolet est puissant, plus elle est grosse
        const t = Math.min(1, q.age / q.life), x = q.x + (q.tx - q.x) * t, y = q.y + (q.ty - q.y) * t, a = Math.atan2(q.ty - q.y, q.tx - q.x), r = BULLET_R[q.w || 0];
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter';
        const tl = r * 9, tr = ctx.createLinearGradient(-tl, 0, 0, 0); tr.addColorStop(0, 'rgba(40,200,150,0)'); tr.addColorStop(1, q.w >= 3 ? 'rgba(255,160,60,.85)' : 'rgba(70,235,170,.8)');
        ctx.fillStyle = tr; ctx.beginPath(); ctx.moveTo(-tl, 0); ctx.lineTo(-2, -r * 0.9); ctx.lineTo(-2, r * 0.9); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.5; ctx.drawImage(fireSprite(q.w >= 3 ? '255,150,50' : '70,235,170'), -r * 2.4, -r * 2.4, r * 4.8, r * 4.8); ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r * 1.2); bg.addColorStop(0, '#e9fff4'); bg.addColorStop(.45, '#3fd9a0'); bg.addColorStop(1, '#0f7a5a');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
      if (s.muzzle > 0 && s.muzzlePos) { // flash de bouche au bout du canon
        ctx.save(); ctx.globalAlpha = Math.min(1, s.muzzle * 10); ctx.fillStyle = '#c9fbff'; ctx.shadowColor = '#35dfff'; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.arc(s.muzzlePos.x, s.muzzlePos.y, (12 + (s.muzzleG || 0) * 5) + (0.12 - s.muzzle) * 130, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      { // feu d'impact (additif) : blanc-jaune → orange → rouge qui s'éteint
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const p of s.fx) {
          const u = p.life / p.max;
          if (p.kind === 'fire') {
            const r = p.r * (1 - u * 0.5), col = u < 0.3 ? '255,235,150' : u < 0.65 ? '255,140,40' : '230,50,20';
            ctx.globalAlpha = 1 - u; ctx.drawImage(fireSprite(col), p.x - r, p.y - r, r * 2, r * 2); ctx.globalAlpha = 1;
          } else if (p.kind === 'spark') {
            ctx.fillStyle = `rgba(255,${200 - u * 100},80,${1 - u})`; ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
          } else {
            ctx.fillStyle = `rgba(255,250,220,${0.8 * (1 - u)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + u * 2.2), 0, 6.283); ctx.fill();
          }
        }
        ctx.restore();
        for (const c of s.coins) { // pièces d'or qui tournent
          const sx = Math.max(0.25, Math.abs(Math.cos(c.age * 11 + c.spin))); ctx.drawImage(getCoinSprite(), c.x - 17 * sx, c.y - 17, 34 * sx, 34);
        }
        for (const f of s.floats) { // « +valeur » qui monte
          const u = f.age / 1.1; ctx.save(); ctx.globalAlpha = 1 - u * u; ctx.textAlign = 'center'; ctx.font = `900 ${f.big ? 30 : 22}px "Arial Black", system-ui`;
          ctx.lineWidth = 5; ctx.strokeStyle = '#5c3300'; ctx.strokeText(f.text, f.x, f.y - u * 50); ctx.fillStyle = '#ffd23a'; ctx.fillText(f.text, f.x, f.y - u * 50); ctx.restore();
        }
      }
      ctx.restore();
      if (s.banner > 0) { // alerte : « UNE BALEINE ARRIVE ! »
        s.banner -= Math.min(0.05, (ts - (s.lastBan || ts)) / 1000); const al = Math.min(1, s.banner * 2), pulse = 1 + Math.sin(ts / 90) * 0.04;
        ctx.save(); ctx.globalAlpha = al; ctx.translate(W / 2, 112); ctx.scale(pulse, pulse); ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(8,20,60,.72)'; ctx.beginPath(); rrect(ctx, -190, -26, 380, 52, 26); ctx.fill(); ctx.strokeStyle = '#6fc8ff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 24px "Arial Black", system-ui'; ctx.fillText(T('🐋 UNE BALEINE ARRIVE !','🐋 A WHALE IS COMING!'), 0, 9); ctx.restore();
      }
      s.lastBan = ts;
      { // bouton TIR (à droite du canon) : on vise avec le doigt, on tire avec lui
        const F = s.FIRE, held = !!s.fireHeld, k = held ? 0.93 : 1;
        ctx.save(); ctx.translate(F.x, F.y); ctx.scale(k, k);
        ctx.shadowColor = 'rgba(0,10,40,.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#7a4b00'; ctx.beginPath(); ctx.arc(0, 0, F.r + 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        const bg = ctx.createLinearGradient(0, -F.r, 0, F.r); bg.addColorStop(0, '#ffe27a'); bg.addColorStop(1, '#d68a10');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, F.r + 3, 0, Math.PI * 2); ctx.fill();
        const rg = ctx.createRadialGradient(-F.r * 0.3, -F.r * 0.4, 3, 0, 0, F.r);
        rg.addColorStop(0, held ? '#ff8a6a' : '#ffb089'); rg.addColorStop(0.55, held ? '#e0261a' : '#f2402a'); rg.addColorStop(1, '#8c0e10');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, F.r - 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -4, 16, 0, Math.PI * 2);
        ctx.moveTo(0, -28); ctx.lineTo(0, -12); ctx.moveTo(0, 4); ctx.lineTo(0, 20); ctx.moveTo(-24, -4); ctx.lineTo(-8, -4); ctx.moveTo(8, -4); ctx.lineTo(24, -4); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TIR', 0, 27); ctx.font = 'bold 12px system-ui'; ctx.fillStyle = '#fff3b0'; ctx.fillText(`-${WEAPONS[s.gun].cost} 🪙`, 0, 41);
        ctx.restore();
      }
      { // bouton CHANGER DE PISTOLET : marron et laiton, avec le pistolet actuel et son prix
        const B = s.SWITCH, owned = sim.weapon + 1, nx = (s.gun + 1) % owned;
        ctx.save(); ctx.translate(B.x, B.y);
        ctx.fillStyle = '#2c160a'; ctx.beginPath(); ctx.arc(0, 0, B.r + 4, 0, Math.PI * 2); ctx.fill();
        const bg = ctx.createLinearGradient(0, -B.r, 0, B.r); bg.addColorStop(0, '#fbe08a'); bg.addColorStop(1, '#a87420'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, B.r + 2, 0, Math.PI * 2); ctx.fill();
        const rg = ctx.createRadialGradient(-8, -10, 3, 0, 0, B.r); rg.addColorStop(0, '#8a5a36'); rg.addColorStop(1, '#3a1f0e'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, B.r - 3, 0, Math.PI * 2); ctx.fill();
        const gs = gunCache[s.gun] || (gunCache[s.gun] = buildGun(s.gun)); ctx.save(); ctx.rotate(Math.PI / 4); ctx.scale(0.36, 0.36); ctx.drawImage(gs, -GUN_PW / 2, -GUN_PIVOT + 20, GUN_PW, GUN_PH); ctx.restore();
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8'; ctx.font = '900 10px system-ui'; ctx.fillText(owned > 1 ? `↻ ${gunName(s.gun).toUpperCase()}` : gunName(s.gun).toUpperCase(), 0, -B.r - 10);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText(`${WEAPONS[s.gun].cost} 🪙/balle`, 0, B.r - 8);
        ctx.restore();
      }
      for (let k = 0; k < WEAPONS.length; k++) { // barre de choix rapide des pistolets (à droite)
        const q = s.QUICK(k), has = k <= sim.weapon, on = k === s.gun, poor = has && sim.budget < WEAPONS[k].cost;
        ctx.save(); ctx.translate(q.x, q.y); ctx.globalAlpha = has ? (poor ? 0.6 : 1) : 0.5;
        ctx.fillStyle = on ? '#ffd45a' : '#2c160a'; ctx.beginPath(); ctx.arc(0, 0, q.r + 3, 0, Math.PI * 2); ctx.fill();
        const rg = ctx.createRadialGradient(-8, -10, 3, 0, 0, q.r); rg.addColorStop(0, on ? '#a8703f' : '#6b3f22'); rg.addColorStop(1, '#2a1408'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, q.r - 1, 0, Math.PI * 2); ctx.fill();
        const gs = gunCache[k] || (gunCache[k] = buildGun(k)); ctx.save(); ctx.scale(0.3, 0.3); ctx.drawImage(gs, -GUN_PW / 2, -GUN_PIVOT + 30, GUN_PW, GUN_PH); ctx.restore();
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui'; ctx.fillText(has ? `${WEAPONS[k].cost}🪙` : '🔒', 0, q.r - 6);
        ctx.fillStyle = '#ffe9a8'; ctx.font = '900 11px system-ui'; ctx.fillText(k + 1, -q.r + 4, -q.r + 12);
        ctx.restore();
      }
      const p = aim;
      if (s.lock != null) { // anneau de verrouillage autour du poisson suivi
        const lf = sim.fish.find((q) => q.id === s.lock);
        if (lf) { ctx.save(); ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -sim.time * 40;
          ctx.beginPath(); ctx.arc(lf.x, lf.y, lf.size * 1.35, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
      }
      ctx.save(); ctx.strokeStyle = '#fff1a6'; ctx.shadowColor = '#52dcff'; ctx.shadowBlur = 15; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.moveTo(p.x - 28, p.y); ctx.lineTo(p.x - 8, p.y); ctx.moveTo(p.x + 8, p.y); ctx.lineTo(p.x + 28, p.y); ctx.moveTo(p.x, p.y - 28); ctx.lineTo(p.x, p.y - 8); ctx.moveTo(p.x, p.y + 8); ctx.lineTo(p.x, p.y + 28); ctx.stroke(); ctx.restore();
      // Interface (style Aqua Hunt) : agrandie sur petit écran pour rester lisible
      if (!s.frameN || s.frameN % 30 === 0) s.cssW = canvas.clientWidth || W;
      s.frameN = (s.frameN || 0) + 1;
      const hk = Math.min(1.7, Math.max(1, (0.6 * W) / s.cssW)); s.hk = hk;
      showBossLabel = false; // la barre de la baleine du bandeau suffit
      drawHud(ctx, s, sim, hk);
      drawTrophy(ctx, s.trophy);
      ctx.textAlign = 'left';

      if (sim.status !== 'playing' && !s.done) { s.done = true; finish({ sessionId: s.sessionId, shots: s.shots, endTick: sim.tick }); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('contextmenu', noMenu);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [screen, finish]); // eslint-disable-line react-hooks/exhaustive-deps

  const resume = () => { if (g.current) { g.current.paused = false; g.current.last = 0; } audioRef.current?.resume(); setScreen('playing'); };
  const pause = () => { if (g.current) g.current.paused = true; audioRef.current?.suspend(); setScreen('paused'); };
  const retry = () => { const p = g.current?.pending; if (p) finish(p); else loadState(); };

  const inPlay = screen === 'playing' || screen === 'paused' || screen === 'sending';
  useEffect(() => { if (inPlay) return; try { if (document.fullscreenElement) document.exitFullscreen(); window.screen.orientation?.unlock?.(); } catch { /* facultatif */ } }, [inPlay]);
  const cur = info && levelConfig(level);
  const levelInfo = info?.levels?.[level - 1];
  const weapon = info?.weapons?.[info.weapon];

  return (
    <div className={`aq-page${inPlay ? ' aq-playing' : ''}`}>
      <header className="gs-top">
        <Logo onClick={onExit} />
        <div className="gs-user">
          {info && <span className="aq-coins" aria-label="Solde de QIVA">⚡ {info.coins} QIVA</span>}
          <button className="ghost-btn" onClick={() => (screen === 'playing' || screen === 'paused' ? endNow() : onExit())}>
            {screen === 'playing' || screen === 'paused' ? T('Quitter la partie','Quit the game') : T('▦ Jeux','▦ Games')}
          </button>
        </div>
      </header>

      <main className="aq-main">
        {screen === 'loading' && <p className="state" role="status">{T('Chargement de l’océan…','Loading the ocean…')}</p>}

        {screen === 'error' && (
          <div className="panel aq-box" role="alert">
            <h2>{T('Un souci est survenu','Something went wrong')}</h2>
            <p>{error || T('Connexion impossible.','Connection failed.')}</p>
            {g.current?.pending && <p className="muted">{T('Ta partie est gardée : réessaie d’envoyer le résultat.','Your game is saved: try sending the result again.')}</p>}
            <button className="gold-btn" onClick={retry}>Réessayer</button>
            <button className="ghost-btn" onClick={onExit}>{T('Retour aux jeux','Back to the games')}</button>
          </div>
        )}

        {screen === 'menu' && info && (
          <div className="aq-menu">
            <div className="aq-hero2">
              <span className="aq-rays" aria-hidden="true" /><span className="aq-bub" aria-hidden="true"><i /><i /><i /><i /><i /></span>
              <img className="aq-whale-img" src="/assets/aqua/blue-whale.webp" alt="" width="200" height="140" />
              <div className="aq-hero2-txt">
                <p className="eyebrow">AQUA HUNT · {T('EXPÉDITION SOUS-MARINE','UNDERWATER EXPEDITION')}</p>
                <h1>{T('Niveau','Level')} {level} <span>· {nm(cur.name)}</span></h1>
                <p>{T('Objectif','Goal')} : <b>{cur.target}</b> {T('poissons','fish')}{cur.boss ? <> {T('et','and')} <b>{cur.whales} {T(`baleine${cur.whales > 1 ? 's' : ''}`, `whale${cur.whales > 1 ? 's' : ''}`)}</b></> : ''}. {T('Les poissons te donnent des points : à chaque seuil, un trophée ! Tu continues tant que tu as du QIVA, et tu quittes quand tu veux.','Fish give you points: a trophy at each threshold! You keep playing while you have QIVA, and you can quit whenever you like.')}</p>
              </div>
            </div>

            <div style={{ textAlign: 'center', margin: '8px 0' }}>
              <p className="muted">{T('Tu joues avec ton solde','You play with your balance')} : <b>{Math.floor(info.coins || 0)} QIVA</b>. {T('Chaque tir en coûte','Each shot costs')} {weapon?.cost ?? 1}. {T('La partie s’arrête quand ton QIVA est épuisé, ou quand tu quittes : le QIVA non tiré te reste.','The game stops when your QIVA runs out, or when you quit: unspent QIVA stays yours.')}</p>
            </div>

            <div className="aq-tiles">
              <div className="aq-tile"><span className="ic">💰</span><small>Mon essence</small><b>{info.coins} <i>QIVA</i></b></div>
              <div className="aq-tile"><span className="ic">🔫</span><small>{T('Pistolet','Gun')}</small><b>{nm(weapon?.name)?.replace(/^(Lanceur|.* launcher)\s*/i, '') || nm(weapon?.name)}</b><em>{weapon?.cost} QIVA / {T('tir','shot')}</em></div>
              <div className="aq-tile"><span className="ic">🗺️</span><small>{T('Niveaux ouverts','Levels unlocked')}</small><b>{info.maxLevel}</b></div>
            </div>

            <section className="aq-card">
              <h3>Niveau</h3>
              <div className="aq-chips" role="listbox" aria-label="Choix du niveau">
                {Array.from({ length: Math.max(5, info.maxLevel + 1) }, (_, i) => i + 1).map((n) => (
                  <button key={n} role="option" aria-selected={n === level} className={`aq-chip${n === level ? ' on' : ''}`} disabled={n > info.maxLevel} onClick={() => setLevel(n)}>
                    <b>{n}</b><small>{n > info.maxLevel ? '🔒' : (info.levels?.[n - 1]?.name ?? '')}</small>
                  </button>
                ))}
              </div>
            </section>

            <section className="aq-card">
              <div className="aq-card-head"><h3>Mes pistolets</h3><button className="ghost-btn" onClick={() => setShop(true)}>Atelier</button></div>
              <div className="aq-guns">
                {info.weapons.map((w) => {
                  const owned = w.id <= info.weapon;
                  return (
                    <div key={w.id} className={`aq-gun${owned ? '' : ' locked'}${w.id === info.weapon ? ' best' : ''}`}>
                      <img src={gunImg(w.id)} alt="" width="68" height="86" />
                      <b>{nm(w.name)}</b>
                      <small>{w.cost} 🪙 / balle</small>
                      <small>Puissance {w.power}</small>
                      <em>{owned ? '✓ à toi' : `🔒 ${w.price} QIVA`}</em>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="aq-card">
              <h3>{T('Connais tes poissons','Know your fish')}</h3>
              <ul className="aq-bestiary">
                <li><span className="b gold">{T('DORÉ','GOLDEN')}</span><p>{T(<>Petit et rapide : bonus de points <b>×3</b>. Fonce dessus avec le pistolet de base !</>, <>Small and fast: <b>×3</b> point bonus. Go for it with the basic gun!</>)}</p></li>
                <li><span className="b steel">{T('BLINDÉ','ARMORED')}</span><p>{T(<>Piège : le petit pistolet ne lui fait rien. Prends un <b>gros pistolet</b> pour +35 %.</>, <>Trap: the small gun does nothing. Take a <b>big gun</b> for +35%.</>)}</p></li>
                <li><span className="b red">{T('TÊTU','STUBBORN')}</span><p>{T('3,5 fois plus résistant : il avale tes balles si tu n’as pas la puissance.','3.5 times tougher: it swallows your shots if you lack the power.')}</p></li>
                <li><span className="b blue">{T('BALEINE','WHALE')}</span><p>{T(<>Un seul passage, ne revient pas. Le <b>Titan</b> rapporte +30 % sur les gros poissons.</>, <>One pass only, never returns. The <b>Titan</b> gives +30% on big fish.</>)}</p></li>
              </ul>
              <p className="muted">{T('Les tirs rapportent des points et des trophées, jamais de QIVA. Les balles ratées sont perdues : vise bien.','Shots earn points and trophies, never QIVA. Missed shots are lost: aim well.')}</p>
            </section>

            {error && <p className="aq-err" role="alert">{error}</p>}
            <button className="gold-btn wide aq-buy" disabled={busy} onClick={() => setCoinShop(true)}>⚡ {T('Acheter du QIVA avec Pi','Buy QIVA with Pi')}</button>
            {info.coins < (info.minStake ?? 10) && !info.dev && (
              <div className="aq-refill">
                <p><b>{T('Pas assez de QIVA.','Not enough QIVA.')}</b> {T('Il en faut au moins','You need at least')} {info.minStake ?? 10} {T('pour plonger : achète du QIVA avec du π.','to dive: buy QIVA with π.')}</p>
                <button className="gold-btn wide" onClick={() => setCoinShop(true)}>⚡ {T('Acheter du QIVA','Buy QIVA')}</button>
                <small className="muted">{T('Le QIVA s’obtient en π, dans la boutique.','QIVA is bought with π in the shop.')}</small>
              </div>
            )}
            <div className="aq-cta">
              <button type="button" className={`aq-snd${sound ? ' on' : ''}`} aria-pressed={sound} aria-label={T('Son','Sound')} onClick={() => toggleSound(!sound)}>{sound ? '🔊' : '🔇'}</button>
              <button className="gold-btn aq-plonge" disabled={busy || (info.coins < (info.minStake ?? 10) && !info.dev)} onClick={start}>{busy ? 'Préparation…' : 'PLONGER →'}</button>
            </div>
          </div>
        )}

        {(screen === 'playing' || screen === 'paused' || screen === 'sending') && (
          <div className="aq-play" ref={wrapRef}>
            <div className="aq-bar">
              <span>🌊 {cur ? nm(cur.name) : ''}</span>
              <button className="ghost-btn" onClick={() => toggleSound(!sound)} aria-label="Musique">{sound ? '🔊' : '🔇'}</button>
              <button className="ghost-btn" onClick={screen === 'paused' ? resume : pause} disabled={screen === 'sending'}>{screen === 'paused' ? T('▶ Reprendre','▶ Resume') : '⏸ Pause'}</button>
            </div>
            <div className={`aq-canvas-wrap${portrait ? ' rot' : ''}${fill ? ' fill' : ''}`}>
              <canvas ref={canvasRef} width={W} height={H} className="aq-canvas" aria-label={T('Jeu Aqua Hunt : touche un poisson pour le viser, appuie sur le bouton TIR pour tirer','Aqua Hunt game: touch a fish to aim, press the FIRE button to shoot')} />
              {screen === 'paused' && <div className="aq-overlay"><h2>Pause</h2><button className="gold-btn" onClick={resume}>{T('Reprendre','Resume')}</button></div>}
              {screen === 'sending' && <div className="aq-overlay" style={{ background: 'transparent', pointerEvents: 'none' }}><p style={{ position: 'absolute', bottom: 14, left: 0, right: 0, textAlign: 'center', opacity: .8 }}>{T('Fin de partie…','Game over…')}</p></div>}
            </div>
            <div className="aq-fab">
              <button className="round" onClick={screen === 'paused' ? resume : pause} disabled={screen === 'sending'} aria-label={screen === 'paused' ? T('Reprendre','Resume') : 'Pause'}>{screen === 'paused' ? '▶' : '⏸'}</button>
              <button className="round" onClick={() => toggleSound(!sound)} aria-label={sound ? T('Couper le son','Mute') : T('Activer le son','Unmute')}>{sound ? '🔊' : '🔇'}</button>
              <button className="round" onClick={endNow} disabled={screen === 'sending'} aria-label={T('Quitter la partie','Quit the game')}>✕</button>
            </div>
            <p className="aq-rotate">{T('↻ Tourne ton téléphone en paysage pour un plus grand océan.','↻ Turn your phone to landscape for a bigger ocean.')}</p>
            <p className="aq-msg" ref={msgRef} role="status" />
          </div>
        )}

        {screen === 'boot' && (
          <div className={`aq-bootx${bootOut ? ' out' : ''}`} role="status" aria-live="polite">
            <div className="bx-rays" aria-hidden="true" />
            <div className="bx-bubbles" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.9) % 7}s`, animationDuration: `${7 + (i % 5) * 1.6}s`, width: `${6 + (i % 4) * 5}px`, height: `${6 + (i % 4) * 5}px` }} />)}</div>
            <p className="bx-brand">ORQIVANA</p>
            <img className="bx-whale" src="/assets/aqua/blue-whale.webp" alt="" width="260" height="180" />
            <h2 className="bx-title">AQUA <span>HUNT</span></h2>
            <p className="bx-sub">{T('Expédition sous-marine','Underwater expedition')}</p>
            <div className="bx-barwrap">
              <div className="bx-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(pct)}><div style={{ width: `${pct}%` }} /></div>
              <p className="bx-pct">{Math.round(pct)}<small> %</small></p>
            </div>
            <p className="bx-tip" key={tip}>{T(['Les poissons dorés donnent un bonus de points ×3.', 'Un poisson blindé résiste au petit pistolet : change d’arme.', 'La baleine ne passe qu’une seule fois : prépare le Titan.', 'Chaque tir coûte du QIVA : vise bien avant de tirer.', 'Les gros poissons paient mieux avec les gros pistolets.'], ['Golden fish give a ×3 point bonus.', 'An armored fish resists the small gun: switch weapon.', 'The whale passes only once: get the Titan ready.', 'Each shot costs QIVA: aim well before firing.', 'Big fish pay more with big guns.'])[tip % 5]}</p>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="panel aq-box aq-result" role="status">
            <div className="aq-big" aria-hidden="true">{result.won ? '🏆' : '🌊'}</div>
            <p className="eyebrow">{T('RÉSULTAT DE L’EXPÉDITION','EXPEDITION RESULT')}</p>
            <h2>{result.won ? T('Niveau réussi !','Level cleared!') : result.reason === 'pieces' ? T('Plus de QIVA engagé','Out of QIVA') : T('Expédition terminée','Expedition over')}</h2>
            <div className="aq-stats">
              <div><b>{result.captures}</b><small>{T('Captures','Catches')}</small></div>
              <div><b>{result.score}</b><small>Points</small></div>
              <div><b>{result.trophies ?? 0}</b><small>{T('Trophées','Trophies')} 🏆</small></div>
              <div><b>−{result.spent ?? 0}</b><small>{T('QIVA tirés','QIVA spent')}</small></div>
              <div><b>+{result.refunded ?? 0}</b><small>{T('QIVA rendus','QIVA refunded')}</small></div>
              <div><b>+{result.xpEarned}</b><small>XP{result.xpCapped ? T(' (plafond du jour)',' (daily cap)') : ''}</small></div>
            </div>
            {result.won && result.wallet.maxLevel > level && <p>{T('Nouveau niveau débloqué','New level unlocked')} : {result.wallet.maxLevel} !</p>}
            <div className="aq-actions">
              <button className="gold-btn" onClick={() => { if (result.won && level < info.maxLevel) setLevel(level + 1); setResult(null); setScreen('menu'); }}>{result.won && level < info.maxLevel ? T('Niveau suivant →','Next level →') : T('Rejouer →','Play again →')}</button>
              <button className="ghost-btn" onClick={onExit}>{T('Changer de jeu','Switch game')}</button>
            </div>
          </div>
        )}
      </main>

      {coinShop && <CoinShop token={token} onClose={() => setCoinShop(false)} onCoins={(c) => setInfo((i) => (i ? { ...i, coins: c } : i))} />}

      {shop && info && (
        <div className="aq-backdrop" onClick={() => setShop(false)} role="presentation">
          <div className="panel aq-modal" role="dialog" aria-modal="true" aria-label={T('Atelier d’équipement','Equipment workshop')} onClick={(e) => e.stopPropagation()}>
            <button className="round aq-close" onClick={() => setShop(false)} aria-label={T('Fermer','Close')}>✕</button>
            <h2>{T('Atelier sous-marin','Underwater workshop')}</h2>
            <p className="muted">{T('Les lanceurs s’achètent une fois avec du QIVA. Tes tirs rapportent des points et de l’XP, jamais de QIVA.','Launchers are bought once with QIVA. Your shots earn points and XP, never QIVA.')}</p>
            {info.weapons.map((w) => (
              <div key={w.id} className="aq-weapon">
                <div><b>{nm(w.name)}</b><small>{T('Puissance','Power')} {w.power} · {w.cost} QIVA {T('par balle','per shot')}</small></div>
                <button className="ghost-btn" disabled={busy || w.id <= info.weapon || (w.id > info.weapon && w.price > info.coins)} onClick={() => buy(w.id)}>
                  {w.id <= info.weapon ? T('Débloqué','Unlocked') : `${w.price} QIVA`}
                </button>
              </div>
            ))}
            {error && <p className="aq-err" role="alert">{error}</p>}
          </div>
        </div>
      )}
      <footer className="aq-foot">{T('Le QIVA est l’essence du jeu : il n’est ni retirable ni échangeable · les points de partie ne se convertissent pas en QIVA · pas de jeu d’argent','QIVA is the game fuel: it cannot be withdrawn or exchanged · game points are not converted into QIVA · no gambling')}</footer>
    </div>
  );
}
