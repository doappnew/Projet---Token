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
export const MAX_TICKS = 360000;     // plafond technique (100 min) : plus de limite de temps de jeu, on joue tant qu'il reste des pièces
export const MIN_SHOT_GAP = 12;      // 5 tirs par seconde au maximum
export const BOSS_TICK = 1320;       // la première baleine arrive à 22 s
export const BOSS_GAP = 1800;        // puis une autre toutes les 30 s

export const LEVELS = [
  { name: 'Récif tropical',       target: 12, hp: [1, 2], speed: [45, 85],   obstacle: 2, boss: false },
  { name: 'Jardin de corail',     target: 17, hp: [1, 3], speed: [60, 110],  obstacle: 4, boss: false },
  { name: 'Épave oubliée',        target: 21, hp: [2, 4], speed: [75, 135],  obstacle: 6, boss: false },
  { name: 'Fosse lumineuse',      target: 25, hp: [3, 5], speed: [90, 155],  obstacle: 7, boss: true },
  { name: 'Territoire des géants', target: 30, hp: [4, 7], speed: [105, 180], obstacle: 9, boss: true },
];
// Chaque lanceur coûte des pièces à CHAQUE balle : plus il est puissant, plus la balle coûte cher.
export const WEAPONS = [
  { name: 'Lanceur débutant', power: 1,  cost: 1,  price: 0 },
  { name: 'Lanceur récif',    power: 3,  cost: 2,  price: 180 },
  { name: 'Lanceur abyssal',  power: 6,  cost: 5,  price: 420 },
  { name: 'Lanceur titan',    power: 12, cost: 10, price: 900 },
];
export const START_COINS = 120;
export const MIN_BUDGET = 40;        // un joueur presque sans pièces peut quand même jouer (le solde ne descend jamais sous 0)
export const GROUP = 3;              // chaque espèce sort par groupes de 3

// ÉCONOMIE : un poisson abattu rapporte EXACTEMENT les pièces que ses balles ont coûté, plus un bonus de 10 %
// (au moins 1 pièce). Les balles perdues (ratées, bloquées) et celles tirées sur un poisson qui s'échappe sont perdues.
export const BONUS = 0.10;
// Stratégie : taux de bonus selon le poisson et le pistolet. Les gros poissons (taille >= BIG_SIZE) et les baleines
// paient mieux quand on les abat avec un gros pistolet : il faut CALCULER quel pistolet utiliser sur quel poisson.
export const BIG_SIZE = 90;
export const BIG_RATE = [0.10, 0.12, 0.18, 0.30];   // bonus par pistolet sur un gros poisson
export const GOLD_RATE = 2.0;                        // poisson doré : la mise revient ×3 (petit, rapide, fragile)
export const ARMOR_RATE = 0.35;                      // poisson blindé : récompense plus forte, mais piège (voir ARMOR)
export const ARMOR = 2;                              // dégâts retirés à chaque balle : le pistolet débutant (puissance 1) ne fait RIEN
export const TOUGH_HP = 3.5;        // les poissons « têtus » ont 3,5 fois plus de résistance : on y laisse beaucoup de pièces

// Espèces : l'ordre est celui des illustrations du client. hp = résistance en « balles de 1 dégât » (le pistolet débutant : 1 balle = 1 dégât), speed = multiplicateur de vitesse,
// w = fréquence d'apparition, group = taille du groupe. Les petites espèces tombent vite, les grosses résistent beaucoup.
export const SPECIES = [
  { id: 'clownfish',     size: [48, 60],   hp: [10, 12],   speed: 1.2,  w: 7,   group: 3 },
  { id: 'blue-tang',     size: [54, 68],   hp: [12, 14],   speed: 1.0,  w: 6,   group: 3 },
  { id: 'yellow-tang',   size: [52, 66],   hp: [12, 14],   speed: 1.0,  w: 6,   group: 3 },
  { id: 'butterflyfish', size: [50, 64],   hp: [10, 12],   speed: 1.1,  w: 6,   group: 3 },
  { id: 'lionfish',      size: [64, 80],   hp: [20, 26],   speed: 0.8,  w: 4,   group: 3 },
  { id: 'grouper',       size: [80, 98],   hp: [45, 55], speed: 0.7,  w: 3,   group: 3 },
  { id: 'barracuda',     size: [72, 88],   hp: [28, 34],  speed: 1.5,  w: 3,   group: 3 },
  { id: 'pufferfish',    size: [66, 82],   hp: [38, 46], speed: 0.65, w: 3,   group: 3 },
  { id: 'sunfish',       size: [96, 116],  hp: [90, 110], speed: 0.5,  w: 1.5, group: 2 },
  { id: 'manta-ray',     size: [100, 122], hp: [85, 100], speed: 0.7,  w: 1.5, group: 2 },
  { id: 'sea-turtle',    size: [82, 100],  hp: [65, 80], speed: 0.45, w: 2,   group: 3 },
  { id: 'hammerhead',    size: [104, 126], hp: [100, 120], speed: 0.9,  w: 1.2, group: 2 },
  { id: 'reef-shark',    size: [94, 114],  hp: [80, 95], speed: 1.1,  w: 1.5, group: 2 },
  { id: 'moray-eel',     size: [68, 84],   hp: [22, 28],   speed: 0.9,  w: 3,   group: 3 },
  { id: 'anglerfish',    size: [72, 90],   hp: [32, 40], speed: 0.75, w: 2,   group: 3 },
];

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

// Trophées : des seuils de POINTS de plus en plus éloignés (50, 200, 500, 1 000, 1 750, 2 800…). Franchir un seuil
// affiche un trophée, la partie continue, et la mer devient plus dure (poissons plus résistants et plus rapides).
export const trophyAt = (n) => Math.round(25 * n * (n + 1) * (n + 2) / 3);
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
    boss: base.boss,                                  // baleines obligatoires pour gagner
    whales: base.boss ? (n >= 8 ? 3 : 2) : 1,         // nombre de baleines géantes dans le niveau
  };
}

export function createSim({ seed, level, weapon, budget, ammo }) {
  const start = budget ?? ammo; // `ammo` : ancien nom, gardé pour compatibilité
  const sim = {
    rng: seed | 0, level, weapon, budget: start, startBudget: start, spent: 0,
    tick: 0, time: 0, spawn: 0, nextId: 1, objective: false,
    fish: [], obstacles: [], captured: 0, score: 0, trophies: 0, shots: 0,
    whalesSpawned: 0, bossKills: 0, bossKilled: false, lastShotTick: -1000,
    status: 'playing', reason: null, violation: null, emit: true, events: [],
  };
  const cfg = levelConfig(level);
  for (let i = 0; i < cfg.obstacle; i++) {
    sim.obstacles.push({ x: range(sim, 100, W - 100), y: range(sim, 150, H - 90), r: range(sim, 25, 48), kind: rnd(sim) > 0.5 ? 'coral' : 'rock' });
  }
  return sim;
}

function pickSpecies(sim) {
  let tot = 0; for (const sp of SPECIES) tot += sp.w;
  let r = rnd(sim) * tot;
  for (let i = 0; i < SPECIES.length; i++) { r -= SPECIES[i].w; if (r <= 0) return i; }
  return 0;
}

// Un poisson d'une espèce donnée. La résistance et la valeur viennent de l'espèce et montent avec le niveau.
function makeFish(sim, speciesIndex, x, y, dir, speed, tough = false) {
  const sp = SPECIES[speciesIndex], lvl = 1 + (sim.level - 1) * 0.2 + sim.trophies * 0.15;
  const size = range(sim, sp.size[0], sp.size[1]);
  const hp = Math.max(1, Math.round(range(sim, sp.hp[0], sp.hp[1] + 1) * lvl * (tough ? TOUGH_HP : 1)));
  return {
    id: sim.nextId++, species: speciesIndex, x, y, vx: dir * speed, vy: range(sim, -20, 20), size, hp, maxHp: hp,
    value: 0, boss: false, hue: speciesIndex * 24, phase: rnd(sim),
    zigzag: rnd(sim) > 0.55, escape: range(sim, 14, 22), age: 0, enraged: false, paid: 0, bonusAcc: 0, tough, gold: false, armor: 0,
  };
}
function makeWhale(sim) {
  const size = range(sim, 150, 185), hp = 250 + sim.level * 50;
  const dir = rnd(sim) > 0.5 ? 1 : -1;
  return {
    id: sim.nextId++, species: -1, x: dir > 0 ? -size : W + size, y: range(sim, 130, H - 200), vx: dir * range(sim, 52, 66), vy: range(sim, -10, 10),
    size, hp, maxHp: hp, value: 0, boss: true, hue: 195, phase: rnd(sim), zigzag: false, escape: 9999, age: 0, enraged: false, paid: 0, bonusAcc: 0, tough: false, gold: false, armor: 0,
  };
}
// Un groupe de 3 poissons de la MÊME espèce, entrant du même côté, l'un derrière l'autre
function spawnGroup(sim) {
  const cfg = levelConfig(sim.level);
  const roll = rnd(sim);
  const gold = roll < 0.13;                                              // poissons dorés : encouragent à jouer
  const armor = !gold && sim.level >= 2 && roll < 0.13 + Math.min(0.2, 0.08 + sim.level * 0.02); // poissons blindés : le piège
  const idx = gold ? Math.floor(rnd(sim) * 4) : pickSpecies(sim), sp = SPECIES[idx];  // les dorés sont de petites espèces
  const fromLeft = rnd(sim) > 0.5, dir = fromLeft ? 1 : -1;
  const tough = !gold && !armor && rnd(sim) < Math.min(0.4, 0.18 + sim.level * 0.03); // des groupes entiers de poissons têtus
  const speed = range(sim, cfg.speed[0], cfg.speed[1]) * sp.speed * (gold ? 1.35 : 1) * (1 + Math.min(10, sim.trophies) * 0.04), baseY = range(sim, 110, H - 150);
  for (let i = 0; i < sp.group; i++) {
    const f = makeFish(sim, idx, 0, 0, dir, speed * range(sim, 0.94, 1.06), tough);
    if (gold) f.gold = true;
    if (armor) { f.armor = ARMOR; f.hp = f.maxHp = Math.round(f.maxHp * 0.8); }
    f.x = fromLeft ? -f.size - i * f.size * 1.5 : W + f.size + i * f.size * 1.5;
    f.y = Math.min(H - 85, Math.max(90, baseY + (i - (sp.group - 1) / 2) * range(sim, 30, 60)));
    sim.fish.push(f);
  }
}

function emit(sim, e) { if (sim.emit) sim.events.push(e); }

function checkEnd(sim) {
  const cfg = levelConfig(sim.level);
  // L'objectif atteint n'arrête PLUS la partie : le niveau est réussi (débloque le suivant) et le joueur continue tant
  // qu'il a des pièces, ou quitte quand il veut. Seule la fin des pièces arrête la partie.
  if (!sim.objective && sim.captured >= cfg.target && (!cfg.boss || sim.bossKills >= cfg.whales)) { sim.objective = true; emit(sim, { type: 'objective' }); }
  if (sim.budget < WEAPONS[0].cost) { sim.status = 'lost'; sim.reason = 'pieces'; return; }
  if (sim.tick >= MAX_TICKS) { sim.status = 'lost'; sim.reason = 'temps'; }
}

function fire(sim, x, y, w) {
  if (sim.status !== 'playing') return;
  if (sim.tick - sim.lastShotTick < MIN_SHOT_GAP) { sim.violation = 'cadence'; return; }
  const wi = w === undefined ? sim.weapon : w;
  if (!Number.isInteger(wi) || wi < 0 || wi > sim.weapon) { sim.violation = 'arme'; return; } // seulement les lanceurs possédés
  const gun = WEAPONS[wi];
  if (sim.budget < gun.cost) { sim.violation = 'pieces'; return; }
  sim.lastShotTick = sim.tick; sim.budget -= gun.cost; sim.spent += gun.cost; sim.shots += 1;
  let blocked = false;
  for (const o of sim.obstacles) {
    const dx = x - o.x, dy = y - o.y, rr = o.r * 0.78;
    if (dx * dx + dy * dy < rr * rr) { blocked = true; break; }
  }
  emit(sim, { type: 'shot', x, y, blocked, w: wi });
  if (!blocked) {
    let target = null, best = Infinity;
    for (const f of sim.fish) {
      const dx = f.x - x, dy = f.y - y, d2 = dx * dx + dy * dy, lim = f.size * 1.05;
      if (d2 < lim * lim && d2 < best) { target = f; best = d2; }
    }
    if (target) {
      const dmg = Math.max(0, gun.power - target.armor); // blindage : un pistolet trop faible ne fait rien
      const big = target.boss || target.size >= BIG_SIZE;
      const rate = target.gold ? GOLD_RATE : target.armor ? ARMOR_RATE : big ? BIG_RATE[wi] : BONUS;
      target.hp -= dmg; target.paid += gun.cost; target.bonusAcc += gun.cost * rate; // seules les balles qui touchent comptent
      emit(sim, { type: 'hit', x, y, w: wi, id: target.id, dmg });
      if (target.boss && !target.enraged && target.hp > 0 && target.hp <= target.maxHp / 2) { target.enraged = true; target.vx *= 1.5; emit(sim, { type: 'phase' }); }
      if (target.hp <= 0) {
        sim.fish = sim.fish.filter((f) => f !== target);
        target.value = target.paid + Math.max(1, Math.round(target.bonusAcc)); // pièces payées + bonus (10 % de base)
        sim.captured += 1; sim.score += target.value; // les captures donnent des POINTS, jamais de QIVA : le budget ne remonte pas
        while (sim.score >= trophyAt(sim.trophies + 1)) { sim.trophies += 1; emit(sim, { type: 'trophy', n: sim.trophies }); }
        if (target.boss) { sim.bossKills += 1; sim.bossKilled = true; }
        emit(sim, { type: 'capture', value: target.value, gold: target.gold, armor: target.armor, boss: target.boss, x: target.x, y: target.y, species: target.species, size: target.size });
      }
    } else emit(sim, { type: 'miss' });
  } else emit(sim, { type: 'blocked' });
  checkEnd(sim);
}

// Avance d'un pas de 1/60 s. `shotsNow` : tirs effectués AVANT ce pas (x, y entiers).
export function step(sim, shotsNow = []) {
  if (sim.status !== 'playing') return;
  for (const s of shotsNow) fire(sim, s.x, s.y, s.w);
  if (sim.status !== 'playing') return;

  const cfg = levelConfig(sim.level);
  sim.tick += 1; sim.time = sim.tick * TICK; sim.spawn += TICK;
  if (sim.spawn > Math.max(1.5, 3.4 - sim.level * 0.12) && sim.fish.length < 14) { spawnGroup(sim); sim.spawn = 0; }
  if (sim.tick >= BOSS_TICK + sim.whalesSpawned * BOSS_GAP && !sim.fish.some((f) => f.boss)) { // une baleine toutes les 30 s environ, tant que la partie dure
    const wh = makeWhale(sim); sim.fish.push(wh); sim.whalesSpawned += 1; emit(sim, { type: 'boss' });
  }
  for (const f of sim.fish) {
    f.age += TICK; f.x += f.vx * TICK;
    f.y += f.vy * TICK + (f.zigzag ? tri(sim.time * 0.48 + f.phase) * 22 * TICK : 0);
    if (f.y < 70 || f.y > H - 55) f.vy *= -1;
    if (f.zigzag && rnd(sim) < 0.012) f.vy = range(sim, -55, 55);
  }
  // La baleine reste BOSS_STAY secondes : si elle n'est pas vaincue, elle quitte la zone et l'expédition échoue.
  // La baleine ne fait qu'UNE traversée et ne revient jamais : quand elle sort de l'autre côté, elle est perdue.
  const gone = (f) => f.boss && ((f.vx > 0 && f.x > W + f.size) || (f.vx < 0 && f.x < -f.size));
  // une baleine qui sort sans être abattue est perdue (une autre arrivera plus tard) ; les poissons sortent de la zone
  sim.fish = sim.fish.filter((f) => (f.boss ? !gone(f) : (!((f.vx < 0 && f.x < -150 - f.size * 4) || (f.vx > 0 && f.x > W + 150 + f.size * 4)) && f.age < f.escape)));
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
    if (sim.tick >= limit) { for (const s of now) fire(sim, s.x, s.y, s.w); break; }
    step(sim, now);
  }
  sim.unusedShots = shots.length - i; // tirs jamais rejoués : refusés par le serveur
  return sim;
}
