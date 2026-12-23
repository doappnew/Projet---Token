process.env.AQUA_MIN_STAKE = '10'; // les tests supposent une mise minimale de 10 ; en production la valeur par défaut est 1
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import crypto from 'node:crypto';
import { createFake } from './fakeSupabase.js';
import { registerAquaRoutes } from '../server/game/aquaRoutes.js';
import { createSim, step, MIN_SHOT_GAP, WEAPONS, SPECIES, MIN_BUDGET } from '../shared/aquaSim.js';

const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);

function setup() {
  const mk = (n) => ({ id: uid(), username: n, xp: 0, xp_today: 0, xp_today_date: today() });
  const alice = { ...mk('alice'), pi_username: 'AliceDev' }, bob = { ...mk('bob'), pi_username: 'bob' };
  const fake = createFake({ players: [alice, bob] });
  const app = express(); app.use(express.json());
  const requireAuth = (req, res, next) => { req.playerId = req.get('x-player'); req.playerId ? next() : res.status(401).json({ error: 'unauthorized' }); };
  registerAquaRoutes(app, { supabase: fake, requireAuth });
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const call = async (p, method, path, body) => {
        const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-player': p.id }, body: body ? JSON.stringify(body) : undefined });
        return { status: r.status, body: await r.json() };
      };
      resolve({ fake, alice, bob, call, close: () => server.close() });
    });
  });
}

// Joueur-robot : lit l'état de la simulation et tire au centre du poisson le plus proche.
// (Il montre aussi la limite connue : un robot bien fait peut jouer comme un humain.)
function playBot(sess, { maxShots = Infinity } = {}) {
  const s = createSim(sess);
  s.emit = false;
  const shots = []; let lockId = -1;
  while (s.status === 'playing' && !s.objective) { // le robot quitte dès que l'objectif est atteint
    let now = [];
    if (shots.length < maxShots && s.tick - s.lastShotTick >= MIN_SHOT_GAP) {
      let f = s.fish.find((x) => x.id === lockId && x.x > 20 && x.x < 1220);  // comme un joueur : on garde sa cible jusqu'à la fin
      if (!f) { f = s.fish.filter((x) => x.x > 20 && x.x < 1220).sort((a, b) => a.x - b.x)[0]; lockId = f ? f.id : -1; }
      const blocked = f && s.obstacles.some((o) => (f.x - o.x) ** 2 + (f.y - o.y) ** 2 < (o.r * 0.78 + 2) ** 2);
      if (f && !blocked) { now = [{ t: s.tick, x: Math.round(f.x), y: Math.round(f.y), w: sess.weapon }]; shots.push(now[0]); }
    }
    step(s, now);
    if (s.tick > 9000) break;
  }
  return { sim: s, shots, endTick: s.tick };
}
// La partie dure vraiment endTick/60 s : on recule l'heure de début de la session pour le test.
const backdate = (t, sessionId, seconds) => {
  const s = t.fake.db.aqua_sessions.find((x) => x.id === sessionId);
  s.started_at = new Date(Date.now() - seconds * 1000).toISOString();
};

const give = (t, p, n) => t.fake.db.qiva_ledger.push({ player_id: p.id, delta: n, kind: 'adjust', ref: `seed:${p.id}:${t.fake.db.qiva_ledger.length}` });
const qbal = (t, p) => t.fake.db.qiva_ledger.filter((l) => l.player_id === p.id).reduce((a, l) => a + l.delta, 0);

test('état initial : 0 QIVA, arme de départ, seul le niveau 1 est ouvert, une plongée coûte 1 QIVA', async () => {
  const t = await setup();
  const r = await t.call(t.alice, 'GET', '/api/aqua/state');
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.coins, r.body.weapon, r.body.maxLevel], [0, 0, 1]);
  assert.equal(r.body.minStake, 10); assert.equal(r.body.qiva, true);
  assert.equal(r.body.levels.length, 5);
  t.close();
});

test('sans QIVA on ne plonge pas ; la mise est débitée et devient le budget de tirs', async () => {
  const t = await setup();
  const no = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  assert.equal(no.status, 409); assert.equal(no.body.error, 'not_enough_coins'); assert.equal(no.body.needRefill, true);
  give(t, t.alice, 1000);
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, stake: 100 });
  assert.equal(s.status, 201); assert.equal(s.body.budget, 100); assert.equal(s.body.coins, 900);
  assert.equal(qbal(t, t.alice), 900);
  const dflt = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  assert.equal(dflt.body.budget, 10); assert.equal(qbal(t, t.alice), 890);
  for (const bad of [0, -3, 1.5, 'x', 10001]) assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, stake: bad })).status, 400);
  const more = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, stake: 5000 });
  assert.equal(more.status, 409); assert.equal(more.body.error, 'not_enough_coins'); assert.equal(qbal(t, t.alice), 890);
  t.close();
});

test('partie complète : le serveur rejoue les tirs ; points et XP, mais AUCUN QIVA gagné en tirant', async () => {
  const t = await setup();
  give(t, t.alice, 10000); t.fake.db.aqua_wallets.push({ player_id: t.alice.id, coins: 0, weapon: 3, max_level: 1 });
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, stake: 10000 });
  assert.equal(s.status, 201);
  const bot = playBot({ seed: s.body.seed, level: 1, weapon: 3, budget: s.body.budget });
  assert.equal(bot.sim.objective, true);
  backdate(t, s.body.sessionId, bot.endTick / 60 + 2);
  const f = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`,
    { shots: bot.shots, endTick: bot.endTick, captures: 999, score: 999999, coins: 999999, won: true });
  assert.equal(f.status, 200);
  assert.equal(f.body.won, true);
  assert.equal(f.body.captures, 12);
  assert.equal(f.body.score, bot.sim.score);
  assert.equal(f.body.coinsEarned, 0);
  assert.equal(f.body.refunded, 10000 - bot.sim.spent);   // seul le QIVA réellement tiré est perdu
  assert.equal(f.body.wallet.coins, 10000 - bot.sim.spent);
  assert.equal(qbal(t, t.alice), 10000 - bot.sim.spent);
  assert.equal(f.body.wallet.maxLevel, 2);
  assert.equal(f.body.xpEarned, Math.min(120, 12 * 3 + 20));
  assert.equal(t.alice.xp, f.body.xpEarned);
  t.close();
});

test('renvoi réseau : terminer deux fois ne change ni le solde ni l’XP', async () => {
  const t = await setup();
  give(t, t.alice, 10000); t.fake.db.aqua_wallets.push({ player_id: t.alice.id, coins: 0, weapon: 3, max_level: 1 });
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, stake: 10000 });
  const bot = playBot({ seed: s.body.seed, level: 1, weapon: 3, budget: s.body.budget });
  backdate(t, s.body.sessionId, bot.endTick / 60 + 2);
  const body = { shots: bot.shots, endTick: bot.endTick };
  await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, body);
  const q = qbal(t, t.alice), xp = t.alice.xp;
  const b = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, body);
  assert.equal(b.status, 200);
  assert.equal(b.body.repeated, true);
  assert.equal(qbal(t, t.alice), q);
  assert.equal(t.alice.xp, xp);
  t.close();
});

test('triche : cadence, partie trop courte, tirs en trop, session d’un autre ; une partie rejetée ne rend pas le QIVA', async () => {
  const t = await setup();
  give(t, t.alice, 100);
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  const id = s.body.sessionId;
  const fin = (p, sid, body) => t.call(p, 'POST', `/api/aqua/sessions/${sid}/finish`, body);
  assert.equal((await fin(t.bob, id, { shots: [], endTick: 0 })).status, 404);
  assert.equal((await fin(t.alice, id, { shots: 'x', endTick: 10 })).status, 400);
  assert.equal((await fin(t.alice, id, { shots: [{ t: 1, x: 5000, y: 1 }], endTick: 10 })).status, 400);
  assert.equal((await fin(t.alice, id, { shots: [{ t: 5, x: 1, y: 1 }, { t: 2, x: 1, y: 1 }], endTick: 10 })).status, 400);
  assert.equal((await fin(t.alice, id, { shots: [], endTick: 6000 })).status, 400);
  assert.equal(t.fake.db.aqua_sessions[0].status, 'rejected');
  assert.equal(qbal(t, t.alice), 90);

  const s2 = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s2.body.sessionId, 60);
  const r2 = await fin(t.alice, s2.body.sessionId, { shots: [{ t: 100, x: 500, y: 300 }, { t: 101, x: 500, y: 300 }], endTick: 300 });
  assert.equal(r2.status, 400);
  assert.equal(t.fake.db.aqua_sessions[1].reject_reason, 'tir_cadence');

  const s3 = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s3.body.sessionId, 160);
  const many = Array.from({ length: s3.body.budget + 5 }, (_, i) => ({ t: 20 + i * MIN_SHOT_GAP, x: 10, y: 10 }));
  const r3 = await fin(t.alice, s3.body.sessionId, { shots: many, endTick: 20 + many.length * MIN_SHOT_GAP + 5 });
  assert.equal(r3.status, 400);
  assert.equal(qbal(t, t.alice), 70);
  t.close();
});

test('un résultat inventé ne rapporte rien : tirs dans le vide = zéro capture, zéro QIVA', async () => {
  const t = await setup();
  give(t, t.alice, 12);
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s.body.sessionId, 30);
  const shots = [{ t: 100, x: 1, y: 1 }, { t: 200, x: 1, y: 1 }];
  const f = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, { shots, endTick: 600, captures: 12, won: true });
  assert.equal(f.status, 200);
  assert.equal(f.body.captures, 0);
  assert.equal(f.body.won, false);
  assert.equal(f.body.coinsEarned, 0);
  assert.equal(f.body.wallet.coins, 2 + 8);   // 12 - 10 engagés + 8 rendus (2 tirs dans le vide)
  assert.equal(f.body.wallet.maxLevel, 1);
  t.close();
});

test('niveaux verrouillés, atelier payé en QIVA (prix fixés par le serveur), plus de recharge gratuite', async () => {
  const t = await setup();
  give(t, t.alice, 1);
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 2 })).body.error, 'level_locked');
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 100 })).status, 400);
  // le lanceur récif coûte 1 QIVA (180 / 200 arrondi au-dessus) ; avec 1 QIVA c'est possible, le lanceur abyssal (3) non
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 2, price: 0 })).body.error, 'not_enough_coins');
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 7, price: 0 })).status, 400);
  const b = await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 1, price: 0 });
  assert.equal(b.status, 200); assert.equal(b.body.weapon, 1); assert.equal(b.body.coins, 0);
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 1 })).body.error, 'already_owned');
  const st = await t.call(t.alice, 'GET', '/api/aqua/state');
  assert.deepEqual(st.body.weapons.map((w) => w.cost), [1, 2, 5, 10]);
  assert.deepEqual(st.body.weapons.map((w) => w.price), [0, 1, 3, 5]);
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/refill', {})).status, 410);
  t.close();
});

test('coût par balle : chaque lanceur coûte 1, 2, 5 ou 10 pièces et seuls les lanceurs possédés se choisissent', () => {
  assert.deepEqual(WEAPONS.map((w) => w.cost), [1, 2, 5, 10]);
  const sim = createSim({ seed: 9, level: 1, weapon: 1, budget: 100 });
  sim.emit = false;
  step(sim, [{ t: 0, x: 1, y: 1, w: 0 }]); assert.equal(sim.budget, 99);
  for (let i = 0; i < MIN_SHOT_GAP; i++) step(sim);
  step(sim, [{ t: sim.tick, x: 1, y: 1, w: 1 }]); assert.equal(sim.budget, 97); assert.equal(sim.spent, 3);
  for (let i = 0; i < MIN_SHOT_GAP; i++) step(sim);
  step(sim, [{ t: sim.tick, x: 1, y: 1, w: 2 }]); // lanceur abyssal non possédé
  assert.equal(sim.violation, 'arme');
  const poor = createSim({ seed: 9, level: 1, weapon: 3, budget: 9 });
  poor.emit = false;
  step(poor, [{ t: 0, x: 1, y: 1, w: 3 }]); // 10 pièces la balle, 9 en poche
  assert.equal(poor.violation, 'pieces');
});

test('les poissons sortent par groupes de la même espèce, avec des résistances très différentes', () => {
  const sim = createSim({ seed: 77, level: 2, weapon: 0, budget: 999 });
  sim.emit = false;
  const seen = new Map();
  for (let i = 0; i < 60 * 80 && sim.status === 'playing'; i++) {
    step(sim);
    for (const f of sim.fish) if (!f.boss && !seen.has(f.id)) seen.set(f.id, f);
  }
  const list = [...seen.values()];
  // chaque espèce arrive par lots de GROUP (3, ou 2 pour les très gros)
  const bySpecies = new Map();
  for (const f of list) bySpecies.set(f.species, (bySpecies.get(f.species) || 0) + 1);
  for (const [sp, n] of bySpecies) assert.equal(n % SPECIES[sp].group, 0, `${SPECIES[sp].id}: ${n}`);
  const hps = list.map((f) => f.maxHp);
  assert.ok(Math.min(...hps) <= 16 && Math.max(...hps) >= 25, 'des petits fragiles et des gros résistants');
});

test('perdre une partie : tout le QIVA engagé est tiré, rien n’est rendu, jamais de solde négatif', async () => {
  const t = await setup();
  give(t, t.alice, 10);
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s.body.sessionId, 40);
  const shots = Array.from({ length: 10 }, (_, i) => ({ t: 30 + i * MIN_SHOT_GAP, x: 1, y: 1, w: 0 }));
  const f = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, { shots, endTick: 600 });
  assert.equal(f.status, 200);
  assert.equal(f.body.spent, 10);
  assert.equal(f.body.coinsEarned, 0);
  assert.equal(f.body.wallet.coins, 0);
  t.close();
});

test('déterminisme : la même graine et les mêmes tirs donnent le même résultat', () => {
  const run = () => playBot({ seed: 4242, level: 3, weapon: 2, budget: 600 });
  const a = run(), b = run();
  assert.equal(a.sim.score, b.sim.score);
  assert.equal(a.endTick, b.endTick);
  assert.deepEqual(a.shots, b.shots);
});

test('niveaux sans fin : la difficulté monte après le niveau 5 et la baleine doit être vaincue', async () => {
  const { levelConfig, createSim: mk, step: st, BOSS_TICK, BOSS_STAY } = await import('../shared/aquaSim.js');
  const c5 = levelConfig(5), c9 = levelConfig(9);
  assert.equal(c9.target, c5.target + 16);
  assert.ok(c9.speed[1] > c5.speed[1] && c9.hp[1] > c5.hp[1] && c9.boss === true);
  assert.equal(levelConfig(60).obstacle, 14); // plafonné
  // la baleine traverse l'écran UNE seule fois sans jamais revenir ; si elle s'échappe, la partie CONTINUE (une autre arrive)
  const sim = mk({ seed: 5, level: 4, weapon: 0, budget: 999 });
  sim.emit = false;
  const dirs = new Map();
  while (sim.status === 'playing' && sim.tick < 6000) { st(sim); for (const f of sim.fish) if (f.boss) { dirs.set(f.id, new Set([...(dirs.get(f.id) || []), Math.sign(f.vx)])); } }
  assert.equal(sim.status, 'playing', 'plus de limite de temps ni de défaite par évasion');
  assert.ok(dirs.size >= 2, 'une nouvelle baleine arrive régulièrement');
  for (const d of dirs.values()) assert.equal(d.size, 1, 'une baleine ne fait jamais demi-tour');
  // un niveau 6 se joue sur le serveur dès qu'il est débloqué
  const t = await setup();
  give(t, t.alice, 10); t.fake.db.aqua_wallets.push({ player_id: t.alice.id, coins: 0, weapon: 0, max_level: 6 });
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 6 });
  assert.equal(s.status, 201);
  const st2 = await t.call(t.alice, 'GET', '/api/aqua/state');
  assert.equal(st2.body.levels.length, 6);
  t.close();
});

test('mode développeur : plonge sans QIVA, tous les pistolets ; un joueur normal reste soumis aux règles', async () => {
  const t = await setup();
  process.env.DEV_USERNAMES = 'x, alicedev'; // comparé au pseudo Pi vérifié, sans tenir compte de la casse
  try {
    const dst = await t.call(t.alice, 'GET', '/api/aqua/state');
    assert.equal(dst.body.dev, true); assert.equal(dst.body.weapon, 3);
    t.fake.db.players.find((p) => p.id === t.bob.id).username = 'alicedev'; // le pseudo libre ne donne aucun droit
    const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
    assert.equal(s.status, 201); assert.equal(s.body.budget, 10);
    assert.equal(qbal(t, t.alice), 0);              // le développeur ne paie pas
    const st = await t.call(t.bob, 'GET', '/api/aqua/state');
    assert.equal(st.body.dev, false);
    assert.equal((await t.call(t.bob, 'POST', '/api/aqua/sessions', { level: 1 })).status, 409);
  } finally { delete process.env.DEV_USERNAMES; }
  t.close();
});

test('stratégie : poissons dorés (mise ×3), poissons blindés (piège) et bonus des gros pistolets sur les gros poissons', async () => {
  const { createSim: mk, step: st, ARMOR, MIN_SHOT_GAP: GAP } = await import('../shared/aquaSim.js');
  const kill = (mut, w) => { // abat un poisson placé devant le tireur et rend la partie
    const sim = mk({ seed: 1, level: 2, weapon: 3, budget: 5000 }); sim.emit = false;
    sim.fish = [Object.assign({ id: 99, species: 0, x: 600, y: 300, vx: 0, vy: 0, size: 60, hp: 10, maxHp: 10, boss: false, tough: false, gold: false, armor: 0, paid: 0, bonusAcc: 0, age: 0, escape: 999, phase: 0, hue: 0, zigzag: false, enraged: false, value: 0 }, mut)];
    let guard = 0;
    while (sim.fish.some((f) => f.id === 99) && guard++ < 400) { st(sim, [{ t: sim.tick, x: 600, y: 300, w }]); for (let i = 0; i < GAP; i++) st(sim); sim.fish.forEach((f) => { if (f.id !== 99) f.x = -9999; }); }
    return sim;
  };
  const normal = kill({}, 0); assert.equal(normal.score, 10 + 1);                  // 10 balles à 1 pièce : +10 %
  const gold = kill({ gold: true }, 0); assert.equal(gold.score, 30);              // doré : mise ×3
  const armored = kill({ armor: ARMOR }, 0); assert.equal(armored.captured, 0);    // débutant : 0 dégât, pièces perdues
  assert.ok(armored.spent > 100);
  const big = kill({ size: 120, hp: 24, maxHp: 24 }, 3); assert.equal(big.score, 20 + 6); // Titan : 2 balles de 10, bonus 30 %
  const bigSmallGun = kill({ size: 120, hp: 24, maxHp: 24 }, 0); assert.equal(bigSmallGun.score, 24 + 2); // débutant : 24 balles, bonus 10 %
});

test('trophées : seuils de points de plus en plus éloignés, comptés selon le score', async () => {
  const { trophyAt } = await import('../shared/aquaSim.js');
  assert.deepEqual([1, 2, 3, 4].map(trophyAt), [50, 200, 500, 1000]);
  const bot = playBot({ seed: 11, level: 1, weapon: 3, budget: 20000 });
  let n = 0; while (bot.sim.score >= trophyAt(n + 1)) n++;
  assert.equal(bot.sim.trophies, n);
  assert.ok(bot.sim.trophies >= 1);
});
