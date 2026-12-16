// ORQIVANA MOTO RUSH — simulation déterministe (même principe qu'Aqua Hunt).
//
// Le navigateur la fait tourner pour l'affichage ; plus tard, le serveur pourra la REJOUER à partir de la graine
// et de la liste des actions du joueur : le résultat ne dépendra jamais d'un chiffre envoyé par le navigateur.
// Déterminisme : aucun Math.random, aucun Date, aucun Math.sin/cos. Uniquement + - * / floor et des entiers.

export const TICK = 1 / 60;
export const MAX_TICKS = 60 * 600;   // 10 minutes maximum
export const ROW = 14;               // distance entre deux rangées d'obstacles (mètres)
export const FIRST_ROW = 10;         // départ tranquille : les 140 premiers mètres sont dégagés
export const LANE_STEP = 0.16;       // la moto change de voie en 12 images (0,2 s)
export const JUMP_TICKS = 36;
export const INVUL_TICKS = 90;
export const START_LIVES = 3;

// density : part des voies "non sûres" qui portent un obstacle ; trucks : camions (infranchissables) autorisés.
export const LEVELS = [
  { name: 'Corniche du matin',   goal: 1200, speed: [22, 32], density: 0.40, trucks: false, low: 0.10 },
  { name: 'Route des palmiers',  goal: 1800, speed: [24, 36], density: 0.50, trucks: true,  low: 0.14 },
  { name: 'Tunnel de la côte',   goal: 2500, speed: [26, 40], density: 0.58, trucks: true,  low: 0.18 },
  { name: 'Autoroute du soir',   goal: 3300, speed: [28, 44], density: 0.65, trucks: true,  low: 0.22 },
  { name: 'Défi de la nuit',     goal: 4200, speed: [30, 48], density: 0.72, trucks: true,  low: 0.26 },
];
export const levelConfig = (n) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, (n | 0) - 1))];

// bruit pseudo-aléatoire entier, identique partout
function hash(seed, i, k) {
  let h = (seed ^ Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(k + 1, 0x85EBCA6B)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297A2D39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Types : 'cone' et 'barrier' sont bas (on peut sauter par-dessus), 'oil' ralentit (on peut sauter), 'truck' est haut.
export const isLow = (t) => t === 'cone' || t === 'barrier' || t === 'oil';

// Chaque rangée a une voie sûre qui bouge d'au plus une voie à la fois : toujours faisable.
function makeRow(sim, i) {
  const cfg = sim.cfg, seed = sim.seed;
  const r = hash(seed, i, 1);
  let safe = sim.safeLast;
  if (r < 0.28 && safe > -1) safe -= 1; else if (r > 0.72 && safe < 1) safe += 1;
  sim.safeLast = safe;
  const cells = [null, null, null], coins = [false, false, false];
  const ramp = Math.min(1, i / 40) * cfg.density;
  for (let l = -1; l <= 1; l++) {
    const k = l + 1, h = hash(seed, i, 10 + k);
    if (l === safe) {
      // obstacle bas sur la voie sûre = il faut sauter ; jamais dans deux rangées de suite (un saut est plus long que l'écart entre rangées)
      if (i - sim.lastLow >= 3 && hash(seed, i, 20) < cfg.low * Math.min(1, i / 30)) { cells[k] = hash(seed, i, 21) < 0.5 ? 'cone' : 'barrier'; sim.lastLow = i; }
      else if (hash(seed, i, 22) < 0.45) coins[k] = true;
    } else if (h < ramp) {
      const t = hash(seed, i, 30 + k);
      cells[k] = cfg.trucks && t < 0.32 ? 'truck' : t < 0.6 ? 'barrier' : t < 0.85 ? 'cone' : 'oil';
    } else if (hash(seed, i, 40 + k) < 0.12) coins[k] = true;
  }
  return { i, z: (FIRST_ROW + i) * ROW, safe, cells, coins };
}

export function ensureRows(sim, uptoZ) {
  while (sim.rows.length === 0 || sim.rows[sim.rows.length - 1].z < uptoZ) sim.rows.push(makeRow(sim, sim.rows.length));
}

export function createSim({ seed, level }) {
  const cfg = levelConfig(level);
  const sim = {
    seed: seed >>> 0, level: Math.max(1, Math.min(LEVELS.length, level | 0)), cfg,
    tick: 0, z: 0, x: 0, lane: 0, jump: -1, speed: cfg.speed[0], slow: 0, lives: START_LIVES, invul: 0,
    coins: 0, hits: 0, status: 'playing', rows: [], safeLast: 0, lastLow: -10, used: new Set(), events: [],
  };
  ensureRows(sim, 400);
  return sim;
}

export const airborne = (sim) => sim.jump >= 0 && jumpHeight(sim.jump) > 0.45;
export function jumpHeight(t) { const u = t / JUMP_TICKS; return 4 * u * (1 - u); }

// actions : tableau de 'L' | 'R' | 'J' appliquées à cette image
export function step(sim, actions = []) {
  if (sim.status !== 'playing') return;
  for (const a of actions) {
    if (a === 'L' && sim.lane > -1) sim.lane -= 1;
    else if (a === 'R' && sim.lane < 1) sim.lane += 1;
    else if (a === 'J' && sim.jump < 0) { sim.jump = 0; sim.events.push({ type: 'jump' }); }
  }
  // déplacement latéral
  if (sim.x < sim.lane) sim.x = Math.min(sim.lane, sim.x + LANE_STEP); else if (sim.x > sim.lane) sim.x = Math.max(sim.lane, sim.x - LANE_STEP);
  if (sim.jump >= 0) { sim.jump += 1; if (sim.jump > JUMP_TICKS) sim.jump = -1; }
  // vitesse : monte avec la distance ; l'huile et les chocs ralentissent
  const f = Math.min(1, sim.z / sim.cfg.goal);
  let v = sim.cfg.speed[0] + (sim.cfg.speed[1] - sim.cfg.speed[0]) * f;
  if (sim.slow > 0) { v *= 0.6; sim.slow -= 1; }
  sim.speed = v;
  sim.z += v * TICK;
  if (sim.invul > 0) sim.invul -= 1;
  ensureRows(sim, sim.z + 400);
  // collisions avec les rangées proches
  const air = airborne(sim);
  for (let n = Math.max(0, Math.floor((sim.z - 2) / ROW) - FIRST_ROW); n < sim.rows.length; n++) {
    const row = sim.rows[n];
    if (row.z - sim.z > 1.6) break;
    if (sim.z - row.z > 1.6) continue;
    for (let k = 0; k < 3; k++) {
      const lane = k - 1, key = n * 3 + k;
      if (Math.abs(sim.x - lane) >= 0.6 || sim.used.has(key)) continue;
      if (row.coins[k]) { sim.used.add(key); sim.coins += 1; sim.events.push({ type: 'coin' }); continue; }
      const o = row.cells[k];
      if (!o) continue;
      if (isLow(o) && air) continue;           // on saute par-dessus
      if (sim.invul > 0) continue;
      sim.used.add(key);
      if (o === 'oil') { sim.slow = 70; sim.events.push({ type: 'oil' }); continue; }
      sim.lives -= 1; sim.hits += 1; sim.invul = INVUL_TICKS; sim.slow = 30; sim.events.push({ type: 'hit', obstacle: o });
    }
  }
  sim.tick += 1;
  if (sim.lives <= 0) { sim.status = 'crashed'; sim.events.push({ type: 'end' }); }
  else if (sim.z >= sim.cfg.goal) { sim.status = 'won'; sim.events.push({ type: 'end' }); }
  else if (sim.tick >= MAX_TICKS) sim.status = 'crashed';
}

export function summary(sim) {
  const won = sim.status === 'won';
  return { won, distance: Math.floor(Math.min(sim.z, sim.cfg.goal)), goal: sim.cfg.goal, coins: sim.coins, lives: sim.lives, hits: sim.hits,
    stars: won ? (sim.lives >= 3 ? 3 : sim.lives === 2 ? 2 : 1) : 0, ticks: sim.tick };
}

// Rejeu complet : liste d'actions { t: image, a: 'L'|'R'|'J' } -> résumé (servira à la validation serveur).
export function replay({ seed, level, inputs }) {
  const sim = createSim({ seed, level });
  const by = new Map();
  for (const e of inputs || []) { if (!by.has(e.t)) by.set(e.t, []); by.get(e.t).push(e.a); }
  while (sim.status === 'playing') step(sim, by.get(sim.tick) || []);
  return summary(sim);
}
