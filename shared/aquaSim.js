// ORQIVANA AQUA HUNT — simulation déterministe, partagée par le navigateur et le serveur.
//
// Le navigateur la fait tourner pour l'affichage ; le serveur la REJOUE à partir des seules données
// qu'il a lui-même fournies (graine, niveau, arme, munitions) et de la liste des tirs du joueur.
// Résultat, score, captures et récompenses sortent donc du rejeu serveur, jamais d'un chiffre envoyé par le client.
//
// Règles pour garder le déterminisme : aucun Math.random, aucun Date, aucun Math.sin/cos (leur dernier bit
// peut changer d'un moteur à l'autre). Uniquement + - * / sqrt floor, qui donnent le même résultat partout.

export const W = 1240, H = 620;
export const TICK = 1 / 60;
export const MAX_TICKS = 9000;       // 150 s de jeu
export const MIN_SHOT_GAP = 12;      // 5 tirs par seconde au maximum
export const BOSS_TICK = 1320;       // le boss arrive à 22 s

export const LEVELS = [
  { name: 'Récif tropical',       target: 12, hp: [1, 2], speed: [45, 85],   obstacle: 2, boss: false },
  { name: 'Jardin de corail',     target: 17, hp: [1, 3], speed: [60, 110],  obstacle: 4, boss: false },
  { name: 'Épave oubliée',        target: 21, hp: [2, 4], speed: [75, 135],  obstacle: 6, boss: false },
  { name: 'Fosse lumineuse',      target: 25, hp: [3, 5], speed: [90, 155],  obstacle: 7, boss: true },
  { name: 'Territoire des géants', target: 30, hp: [4, 7], speed: [105, 180], obstacle: 9, boss: true },
];
export const WEAPONS = [
  { name: 'Lanceur débutant', power: 1, price: 0 },
  { name: 'Lanceur récif',    power: 2, price: 180 },
  { name: 'Lanceur abyssal',  power: 3, price: 420 },
  { name: 'Lanceur titan',    power: 5, price: 900 },
];
export const START_COINS = 120;
export const AMMO_PACK = { ammo: 20, price: 40, max: 2 };
export const baseAmmo = (level) => 120 + 20 * level;

// Générateur pseudo-aléatoire à graine (mulberry32)
function rnd(sim) {
  sim.rng = (sim.rng + 0x6d2b79f5) | 0;
  let t = sim.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const range = (sim, a, b) => a + rnd(sim) * (b - a);
// Onde triangulaire de période 1, valeurs de -1 à 1 (remplace sin)
const tri = (u) => { const f = u - Math.floor(u); return f < 0.5 ? 4 * f - 1 : 3 - 4 * f; };

export const MAX_LEVEL = 99;
export const BOSS_STAY = 35; // secondes avant que la baleine ne quitte la zone
// Au-delà du niveau 5, la difficulté continue de monter progressivement (formule de la V2 du prototype)
export function levelConfig(level) {
  const n = Math.max(1, level);
  const base = LEVELS[Math.min(n, LEVELS.length) - 1];
  const extra = Math.max(0, n - LEVELS.length);
  return {
    name: extra ? `${base.name} · profondeur ${extra}` : base.name,
    target: base.target + extra * 4,
    hp: [base.hp[0] + extra, base.hp[1] + extra * 2],
    speed: [base.speed[0] + extra * 8, base.speed[1] + extra * 10],
    obstacle: Math.min(14, base.obstacle + Math.floor(extra / 2)),
    boss: base.boss,
  };
}

export function createSim({ seed, level, weapon, ammo }) {
  const sim = {
    rng: seed | 0, level, weapon, ammo, ammoStart: ammo,
    tick: 0, time: 0, spawn: 0, nextId: 1,
    fish: [], obstacles: [], captured: 0, score: 0, shots: 0,
    bossSpawned: false, bossKilled: false, lastShotTick: -1000,
    status: 'playing', reason: null, violation: null, emit: true, events: [],
  };
  const cfg = levelConfig(level);
  for (let i = 0; i < cfg.obstacle; i++) {
    sim.obstacles.push({ x: range(sim, 100, W - 100), y: range(sim, 150, H - 90), r: range(sim, 25, 48), kind: rnd(sim) > 0.5 ? 'coral' : 'rock' });
  }
  return sim;
}

function makeFish(sim, boss) {
  const cfg = levelConfig(sim.level);
  const size = boss ? range(sim, 130, 165) : range(sim, 45, 95);
  // Plus le poisson est gros, plus il résiste ; jamais moins de 2 : un tir ne tue pas un poisson.
  const fat = (size - 45) / 50;
  const hp = boss ? 18 + sim.level * 6 : Math.round((Math.max(2, cfg.hp[0]) + fat * (cfg.hp[1] - cfg.hp[0] + 1)) * 2.5); // robustes : plusieurs tirs même pour un petit poisson
  const fromLeft = rnd(sim) > 0.5;
  const dir = fromLeft ? 1 : -1;
  const speed = range(sim, cfg.speed[0], cfg.speed[1]) * (boss ? 0.62 : 1);
  return {
    id: sim.nextId++,
    x: fromLeft ? -size : W + size, y: range(sim, 90, H - 85),
    vx: dir * speed, vy: range(sim, -20, 20), size, hp, maxHp: hp,
    value: boss ? 180 + sim.level * 35 : Math.round(size * 1.5 + sim.level * 3),
    boss, hue: boss ? 195 : Math.floor(range(sim, 0, 360)), phase: rnd(sim),
    zigzag: rnd(sim) > 0.55, escape: boss ? BOSS_STAY : range(sim, 8, 15), age: 0, enraged: false,
  };
}

function emit(sim, e) { if (sim.emit) sim.events.push(e); }

function checkEnd(sim) {
  const cfg = levelConfig(sim.level);
  if (sim.captured >= cfg.target && (!cfg.boss || sim.bossKilled)) { sim.status = 'won'; return; }
  if (sim.ammo <= 0) { sim.status = 'lost'; sim.reason = 'munitions'; return; }
  if (sim.tick >= MAX_TICKS) { sim.status = 'lost'; sim.reason = 'temps'; }
}

function fire(sim, x, y) {
  if (sim.status !== 'playing') return;
  if (sim.tick - sim.lastShotTick < MIN_SHOT_GAP) { sim.violation = 'cadence'; return; }
  if (sim.ammo <= 0) { sim.violation = 'munitions'; return; }
  sim.lastShotTick = sim.tick; sim.ammo -= 1; sim.shots += 1;
  let blocked = false;
  for (const o of sim.obstacles) {
    const dx = x - o.x, dy = y - o.y, rr = o.r * 0.78;
    if (dx * dx + dy * dy < rr * rr) { blocked = true; break; }
  }
  emit(sim, { type: 'shot', x, y, blocked });
  if (!blocked) {
    let target = null, best = Infinity;
    for (const f of sim.fish) {
      const dx = f.x - x, dy = f.y - y, d2 = dx * dx + dy * dy, lim = f.size * 1.05;
      if (d2 < lim * lim && d2 < best) { target = f; best = d2; }
    }
    if (target) {
      // Un seul tir ne tue jamais un poisson intact : le premier impact laisse au moins 1 point de vie.
      const dmg = target.hp === target.maxHp ? Math.min(WEAPONS[sim.weapon].power, target.hp - 1) : WEAPONS[sim.weapon].power;
      target.hp -= dmg;
      emit(sim, { type: 'hit', x, y });
      if (target.boss && !target.enraged && target.hp > 0 && target.hp <= target.maxHp / 2) { target.enraged = true; target.vx *= 1.5; emit(sim, { type: 'phase' }); }
      if (target.hp <= 0) {
        sim.fish = sim.fish.filter((f) => f !== target);
        sim.captured += 1; sim.score += target.value;
        if (target.boss) sim.bossKilled = true;
        emit(sim, { type: 'capture', value: target.value, boss: target.boss });
      }
    } else emit(sim, { type: 'miss' });
  } else emit(sim, { type: 'blocked' });
  checkEnd(sim);
}

// Avance d'un pas de 1/60 s. `shotsNow` : tirs effectués AVANT ce pas (x, y entiers).
export function step(sim, shotsNow = []) {
  if (sim.status !== 'playing') return;
  for (const s of shotsNow) fire(sim, s.x, s.y);
  if (sim.status !== 'playing') return;

  const cfg = levelConfig(sim.level);
  sim.tick += 1; sim.time = sim.tick * TICK; sim.spawn += TICK;
  if (sim.spawn > Math.max(0.45, 1.45 - sim.level * 0.09) && sim.fish.length < 12) { sim.fish.push(makeFish(sim, false)); sim.spawn = 0; }
  if (cfg.boss && !sim.bossSpawned && sim.tick >= BOSS_TICK) { sim.fish.push(makeFish(sim, true)); sim.bossSpawned = true; emit(sim, { type: 'boss' }); }
  for (const f of sim.fish) {
    f.age += TICK; f.x += f.vx * TICK;
    f.y += f.vy * TICK + (f.zigzag ? tri(sim.time * 0.48 + f.phase) * 22 * TICK : 0);
    if (f.y < 70 || f.y > H - 55) f.vy *= -1;
    if (f.zigzag && rnd(sim) < 0.012) f.vy = range(sim, -55, 55);
    if (f.boss && (f.x < 60 || f.x > W - 60)) { f.vx = -f.vx; f.x = f.x < 60 ? 60 : W - 60; }
  }
  // La baleine reste BOSS_STAY secondes : si elle n'est pas vaincue, elle quitte la zone et l'expédition échoue.
  if (sim.fish.some((f) => f.boss && f.age >= f.escape)) { sim.status = 'lost'; sim.reason = 'baleine'; return; }
  sim.fish = sim.fish.filter((f) => f.boss || (f.x > -150 && f.x < W + 150 && f.age < f.escape));
  checkEnd(sim);
}

// Rejeu complet : utilisé par le serveur pour calculer le résultat à partir des tirs.
// shots : [{ t, x, y }] triés par t. endTick : dernier pas joué par le joueur.
export function replay(params, shots, endTick) {
  const sim = createSim(params);
  sim.emit = false;
  const limit = Math.min(endTick, MAX_TICKS);
  let i = 0;
  while (sim.status === 'playing' && !sim.violation) {
    const now = [];
    while (i < shots.length && shots[i].t === sim.tick) now.push(shots[i++]);
    if (sim.tick >= limit) { for (const s of now) fire(sim, s.x, s.y); break; }
    step(sim, now);
  }
  sim.unusedShots = shots.length - i; // tirs jamais rejoués : refusés par le serveur
  return sim;
}
