// ORQIVANA MOTO RUSH — simulation déterministe (v2), partagée par le navigateur et, plus tard, le serveur.
//
// Règles du jeu : le pilote accélère (ACCÉLÉRER), freine (FREIN) et se déplace latéralement (boutons ou inclinaison
// du téléphone) pour éviter les obstacles fixes et dépasser les véhicules qui roulent. Il n'y a AUCUNE pièce ni
// récompense à ramasser sur la route : la seule récompense est le jeton de victoire, à l'arrivée.
//
// Le navigateur la fait tourner pour l'affichage ; le serveur pourra la REJOUER à partir de la graine et de la liste
// des commandes du joueur : le résultat ne dépendra jamais d'un chiffre envoyé par le navigateur.
// Déterminisme : aucun Math.random, aucun Date, aucun Math.sin/cos. Uniquement + - * / floor et des entiers.

export const TICK = 1 / 60;
export const MAX_TICKS = 60 * 900;   // 15 minutes maximum
export const ROW = 22;               // distance entre deux rangées d'obstacles fixes (mètres)
export const FIRST_ROW = 6;          // départ tranquille : les 130 premiers mètres sont dégagés
export const START_LIVES = 3;
export const INVUL_TICKS = 90;       // 1,5 s sans dégât après un choc
export const SPAWN_AHEAD = 320;      // les véhicules apparaissent loin devant
export const LANE_LIMIT = 1.3;       // la moto reste sur la chaussée
export const MIN_KMH = 20;
export const BOOST_EXTRA = 40, BOOST_DRAIN = 0.3, BOOST_REGEN = 0.07;
export const GAS_ACC = 44;          // accélération (km/h par seconde) quand on appuie sur ACCÉLÉRER

// vmax : vitesse maximale (km/h) ; cruise : vitesse sans toucher aux pédales ; density : part des voies non sûres occupées par un obstacle fixe ;
// traffic : vitesses des véhicules (km/h) ; gap : distance moyenne (m) entre deux véhicules.
export const LEVELS = [
  { name: 'Corniche du matin',   goal: 1500, vmax: 160, cruise: 85,  density: 0.35, traffic: [45, 70], gap: 120 },
  { name: 'Route des palmiers',  goal: 2000, vmax: 170, cruise: 90,  density: 0.45, traffic: [50, 75], gap: 100 },
  { name: 'Crépuscule sur la côte', goal: 3000, vmax: 180, cruise: 96, density: 0.52, traffic: [55, 80], gap: 85 },
  { name: 'Autoroute du soir',   goal: 3200, vmax: 190, cruise: 102, density: 0.60, traffic: [60, 90], gap: 70 },
  { name: 'Défi de la nuit',     goal: 4000, vmax: 200, cruise: 108, density: 0.68, traffic: [65, 95], gap: 60 },
];
export const levelConfig = (n) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, (n | 0) - 1))];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function hash(seed, i, k) {
  let h = (seed ^ Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(k + 1, 0x85EBCA6B)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297A2D39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Obstacles fixes : barrière, cône, flaque d'huile. Chaque rangée garde une voie sûre qui bouge d'au plus une voie à la fois.
function makeRow(sim, i) {
  const cfg = sim.cfg, seed = sim.seed;
  const r = hash(seed, i, 1);
  let safe = sim.safeLast;
  if (r < 0.25 && safe > -1) safe -= 1; else if (r > 0.75 && safe < 1) safe += 1;
  sim.safeLast = safe;
  const cells = [null, null, null], ramp = Math.min(1, i / 30) * cfg.density;
  for (let k = 0; k < 3; k++) {
    if (k - 1 === safe) continue;
    if (hash(seed, i, 10 + k) < ramp) { const t = hash(seed, i, 30 + k); cells[k] = t < 0.5 ? 'barrier' : t < 0.8 ? 'cone' : 'oil'; }
  }
  return { i, z: (FIRST_ROW + i) * ROW, safe, cells };
}
export function ensureRows(sim, uptoZ) {
  while (sim.rows.length === 0 || sim.rows[sim.rows.length - 1].z < uptoZ) sim.rows.push(makeRow(sim, sim.rows.length));
}

export function createSim({ seed, level }) {
  const cfg = levelConfig(level);
  const sim = {
    seed: seed >>> 0, level: Math.max(1, Math.min(LEVELS.length, level | 0)), cfg,
    tick: 0, z: 0, x: 0, vx: 0, kmh: cfg.cruise, steer: 0, gas: false, brake: false, boost: false, boosting: false, energy: 1,
    slow: 0, lives: START_LIVES, invul: 0, hits: 0, status: 'playing',
    rows: [], safeLast: 0, used: new Set(), traffic: [], nextSpawn: 150, spawnIdx: 0, events: [],
  };
  ensureRows(sim, 700);
  return sim;
}

// act : { s: -20..20 (direction), g: bool (accélérer), b: bool (freiner), k: bool (boost) } — seulement ce qui change.
export function step(sim, act) {
  if (sim.status !== 'playing') return;
  if (act) {
    if (act.s !== undefined) sim.steer = clamp(Math.round(act.s), -20, 20) / 20;
    if (act.g !== undefined) sim.gas = !!act.g;
    if (act.b !== undefined) sim.brake = !!act.b;
    if (act.k !== undefined) sim.boost = !!act.k;
  }
  // vitesse
  const cfg = sim.cfg;
  if (sim.brake) sim.kmh -= 95 * TICK;
  else if (sim.gas) sim.kmh += GAS_ACC * TICK;
  else sim.kmh += (sim.kmh > cfg.cruise ? -10 : 10) * TICK * (Math.abs(sim.kmh - cfg.cruise) < 0.3 ? 0 : 1);
  // boost : réserve d'énergie qui se vide en roulant gaz + boost, et se recharge sinon
  sim.boosting = sim.boost && sim.gas && !sim.brake && sim.energy > 0.02;
  if (sim.boosting) { sim.kmh += 60 * TICK; sim.energy = Math.max(0, sim.energy - BOOST_DRAIN * TICK); }
  else { sim.energy = Math.min(1, sim.energy + BOOST_REGEN * TICK); if (sim.kmh > cfg.vmax) sim.kmh = sim.gas ? Math.max(cfg.vmax, sim.kmh - GAS_ACC * TICK - 30 * TICK) : Math.max(cfg.vmax, sim.kmh - 30 * TICK); }
  sim.kmh = clamp(sim.kmh, MIN_KMH, cfg.vmax + BOOST_EXTRA);
  const slipped = sim.slow > 0; if (slipped) sim.slow -= 1;
  const v = (sim.kmh / 3.6) * (slipped ? 0.65 : 1);
  sim.speed = v;
  sim.z += v * TICK;
  // direction (plus lente sur l'huile)
  sim.vx += (sim.steer * 10 * (slipped ? 0.45 : 1) - sim.vx * 4.2) * TICK;
  sim.x += sim.vx * TICK;
  if (sim.x > LANE_LIMIT) { sim.x = LANE_LIMIT; if (sim.vx > 0) sim.vx = 0; }
  if (sim.x < -LANE_LIMIT) { sim.x = -LANE_LIMIT; if (sim.vx < 0) sim.vx = 0; }
  if (sim.invul > 0) sim.invul -= 1;
  ensureRows(sim, sim.z + 700);
  // apparition des véhicules
  while (sim.z >= sim.nextSpawn) {
    const n = sim.spawnIdx++;
    const lane = Math.floor(hash(sim.seed, n, 50) * 3) - 1;
    const kmh = cfg.traffic[0] + hash(sim.seed, n, 51) * (cfg.traffic[1] - cfg.traffic[0]);
    sim.traffic.push({ n, lane, z: sim.z + SPAWN_AHEAD, kmh, hit: false });
    sim.nextSpawn += cfg.gap * (0.6 + hash(sim.seed, n, 52) * 0.8);
  }
  for (const e of sim.traffic) e.z += (e.kmh / 3.6) * TICK;
  while (sim.traffic.length && sim.traffic[0].z < sim.z - 60) sim.traffic.shift();
  // collisions : obstacles fixes
  const hitNow = (what) => { sim.lives -= 1; sim.hits += 1; sim.invul = INVUL_TICKS; sim.kmh = Math.max(MIN_KMH, sim.kmh * 0.45); sim.events.push({ type: 'hit', what }); };
  for (let n = Math.max(0, Math.floor((sim.z - 3) / ROW) - FIRST_ROW); n < sim.rows.length; n++) {
    const row = sim.rows[n];
    if (row.z - sim.z > 2) break;
    if (sim.z - row.z > 2) continue;
    for (let k = 0; k < 3; k++) {
      const o = row.cells[k], key = n * 3 + k;
      if (!o || sim.used.has(key) || Math.abs(sim.x - (k - 1)) >= 0.55) continue;
      if (sim.invul > 0) continue;
      sim.used.add(key);
      if (o === 'oil') { sim.slow = 80; sim.events.push({ type: 'oil' }); } else hitNow(o);
    }
  }
  // collisions : véhicules
  for (const e of sim.traffic) {
    if (e.hit || Math.abs(e.z - sim.z) >= 2.6 || Math.abs(sim.x - e.lane) >= 0.62 || sim.invul > 0) continue;
    e.hit = true; hitNow('vehicle');
  }
  sim.tick += 1;
  if (sim.lives <= 0) { sim.status = 'crashed'; sim.events.push({ type: 'end' }); }
  else if (sim.z >= cfg.goal) { sim.status = 'won'; sim.events.push({ type: 'end' }); }
  else if (sim.tick >= MAX_TICKS) sim.status = 'crashed';
}

export function summary(sim) {
  const won = sim.status === 'won';
  return { won, distance: Math.floor(Math.min(sim.z, sim.cfg.goal)), goal: sim.cfg.goal, lives: sim.lives, hits: sim.hits,
    stars: won ? (sim.lives >= 3 ? 3 : sim.lives === 2 ? 2 : 1) : 0, ticks: sim.tick };
}

// Rejeu complet : liste de commandes { t: image, s?, g?, b? } -> résumé (servira à la validation serveur).
export function replay({ seed, level, inputs }) {
  const sim = createSim({ seed, level });
  const by = new Map();
  for (const e of inputs || []) by.set(e.t, e);
  while (sim.status === 'playing') step(sim, by.get(sim.tick));
  return summary(sim);
}
