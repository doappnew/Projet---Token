import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import crypto from 'node:crypto';
import { createFake } from './fakeSupabase.js';
import { registerAquaRoutes } from '../server/game/aquaRoutes.js';
import { createSim, step, MIN_SHOT_GAP, baseAmmo, WEAPONS } from '../shared/aquaSim.js';

const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);

function setup() {
  const mk = (n) => ({ id: uid(), username: n, xp: 0, xp_today: 0, xp_today_date: today() });
  const alice = mk('alice'), bob = mk('bob');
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
  const shots = [];
  while (s.status === 'playing') {
    let now = [];
    if (shots.length < maxShots && s.tick - s.lastShotTick >= MIN_SHOT_GAP) {
      const f = s.fish.filter((x) => x.x > 20 && x.x < 980).sort((a, b) => a.x - b.x)[0];
      if (f) { now = [{ t: s.tick, x: Math.round(f.x), y: Math.round(f.y) }]; shots.push(now[0]); }
    }
    step(s, now);
    if (s.tick > 6000) break;
  }
  return { sim: s, shots, endTick: s.tick };
}
// La partie dure vraiment endTick/60 s : on recule l'heure de début de la session pour le test.
const backdate = (t, sessionId, seconds) => {
  const s = t.fake.db.aqua_sessions.find((x) => x.id === sessionId);
  s.started_at = new Date(Date.now() - seconds * 1000).toISOString();
};

test('état initial : 120 pièces, arme de départ, seul le niveau 1 est ouvert', async () => {
  const t = await setup();
  const r = await t.call(t.alice, 'GET', '/api/aqua/state');
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.coins, r.body.weapon, r.body.maxLevel], [120, 0, 1]);
  assert.equal(r.body.levels.length, 5);
  t.close();
});

test('partie complète : le serveur rejoue les tirs et calcule pièces, XP et niveau suivant', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  assert.equal(s.status, 201);
  assert.equal(s.body.ammo, baseAmmo(1));
  const bot = playBot({ seed: s.body.seed, level: 1, weapon: 0, ammo: s.body.ammo });
  assert.equal(bot.sim.status, 'won');
  backdate(t, s.body.sessionId, bot.endTick / 60 + 2);
  // Le client envoie aussi des champs truqués : ils doivent être ignorés
  const f = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`,
    { shots: bot.shots, endTick: bot.endTick, captures: 999, score: 999999, coins: 999999, won: true });
  assert.equal(f.status, 200);
  assert.equal(f.body.won, true);
  assert.equal(f.body.captures, 12);
  assert.equal(f.body.score, bot.sim.score);
  assert.equal(f.body.coinsEarned, bot.sim.score);
  assert.equal(f.body.wallet.coins, 120 + bot.sim.score);
  assert.equal(f.body.wallet.maxLevel, 2);
  assert.equal(f.body.xpEarned, Math.min(120, 12 * 3 + 20));
  assert.equal(t.alice.xp, f.body.xpEarned);
  t.close();
});

test('renvoi réseau : terminer deux fois ne crédite qu’une fois', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  const bot = playBot({ seed: s.body.seed, level: 1, weapon: 0, ammo: s.body.ammo });
  backdate(t, s.body.sessionId, bot.endTick / 60 + 2);
  const body = { shots: bot.shots, endTick: bot.endTick };
  const a = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, body);
  const coins = t.fake.db.aqua_wallets[0].coins, xp = t.alice.xp;
  const b = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, body);
  assert.equal(b.status, 200);
  assert.equal(b.body.repeated, true);
  assert.equal(b.body.coinsEarned, a.body.coinsEarned);
  assert.equal(t.fake.db.aqua_wallets[0].coins, coins);
  assert.equal(t.alice.xp, xp);
  t.close();
});

test('triche : tirs trop rapprochés, partie trop courte, tirs en trop, session d’un autre', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  const id = s.body.sessionId;
  const fin = (p, sid, body) => t.call(p, 'POST', `/api/aqua/sessions/${sid}/finish`, body);
  // un autre joueur ne peut pas clôturer ma session
  assert.equal((await fin(t.bob, id, { shots: [], endTick: 0 })).status, 404);
  // entrées invalides
  assert.equal((await fin(t.alice, id, { shots: 'x', endTick: 10 })).status, 400);
  assert.equal((await fin(t.alice, id, { shots: [{ t: 1, x: 5000, y: 1 }], endTick: 10 })).status, 400);
  assert.equal((await fin(t.alice, id, { shots: [{ t: 5, x: 1, y: 1 }, { t: 2, x: 1, y: 1 }], endTick: 10 })).status, 400);
  // partie annoncée de 100 s alors qu'à peine une seconde s'est écoulée
  assert.equal((await fin(t.alice, id, { shots: [], endTick: 6000 })).status, 400);
  assert.equal(t.fake.db.aqua_sessions[0].status, 'rejected');
  assert.equal(t.fake.db.aqua_wallets[0].coins, 120);

  // cadence impossible : deux tirs au même pas
  const s2 = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s2.body.sessionId, 60);
  const r2 = await fin(t.alice, s2.body.sessionId, { shots: [{ t: 100, x: 500, y: 300 }, { t: 101, x: 500, y: 300 }], endTick: 300 });
  assert.equal(r2.status, 400);
  assert.equal(t.fake.db.aqua_sessions[1].reject_reason, 'tir_cadence');

  // plus de tirs que de munitions
  const s3 = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s3.body.sessionId, 160);
  const many = Array.from({ length: s3.body.ammo + 5 }, (_, i) => ({ t: 20 + i * MIN_SHOT_GAP, x: 10, y: 10 }));
  const r3 = await fin(t.alice, s3.body.sessionId, { shots: many, endTick: 20 + many.length * MIN_SHOT_GAP + 5 });
  assert.equal(r3.status, 400);
  assert.equal(t.fake.db.aqua_wallets[0].coins, 120);
  t.close();
});

test('un résultat inventé ne rapporte rien : tirs dans le vide = zéro capture', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1 });
  backdate(t, s.body.sessionId, 30);
  const shots = [{ t: 100, x: 1, y: 1 }, { t: 200, x: 1, y: 1 }];
  const f = await t.call(t.alice, 'POST', `/api/aqua/sessions/${s.body.sessionId}/finish`, { shots, endTick: 600, captures: 12, won: true });
  assert.equal(f.status, 200);
  assert.equal(f.body.captures, 0);
  assert.equal(f.body.won, false);
  assert.equal(f.body.coinsEarned, 0);
  assert.equal(f.body.wallet.maxLevel, 1);
  t.close();
});

test('niveaux verrouillés, atelier et paquets de munitions : prix décidés par le serveur', async () => {
  const t = await setup();
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 2 })).body.error, 'level_locked');
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 100 })).status, 400);
  // 120 pièces : un paquet de munitions (40) passe, le lanceur récif (180) non
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 1 })).body.error, 'not_enough_coins');
  const p = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, packs: 2 });
  assert.equal(p.status, 201);
  assert.equal(p.body.ammo, baseAmmo(1) + 40);
  assert.equal(p.body.coins, 120 - 80);
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, packs: 3 })).status, 400); // max 2
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 1, packs: 2 })).body.error, 'not_enough_coins');
  // l'arme demandée est inconnue / le prix envoyé par le client est ignoré
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 7, price: 0 })).status, 400);
  t.fake.db.aqua_wallets[0].coins = 1000;
  const b = await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 1, price: 0 });
  assert.equal(b.status, 200);
  assert.equal(b.body.coins, 1000 - WEAPONS[1].price);
  assert.equal((await t.call(t.alice, 'POST', '/api/aqua/shop/weapon', { weapon: 1 })).body.error, 'already_owned');
  t.close();
});

test('déterminisme : la même graine et les mêmes tirs donnent le même résultat', () => {
  const run = () => playBot({ seed: 4242, level: 3, weapon: 2, ammo: baseAmmo(3) });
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
  // la baleine arrive à 22 s et repart après BOSS_STAY s si elle n'est pas vaincue
  const sim = mk({ seed: 5, level: 4, weapon: 0, ammo: 999 });
  sim.emit = false;
  while (sim.status === 'playing') st(sim);
  assert.equal(sim.status, 'lost');
  assert.equal(sim.reason, 'baleine');
  assert.ok(sim.tick >= BOSS_TICK + BOSS_STAY * 60 - 2 && sim.tick <= BOSS_TICK + BOSS_STAY * 60 + 2);
  // un niveau 6 se joue sur le serveur dès qu'il est débloqué
  const t = await setup();
  t.fake.db.aqua_wallets.push({ player_id: t.alice.id, coins: 120, weapon: 0, max_level: 6 });
  const s = await t.call(t.alice, 'POST', '/api/aqua/sessions', { level: 6 });
  assert.equal(s.status, 201);
  const st2 = await t.call(t.alice, 'GET', '/api/aqua/state');
  assert.equal(st2.body.levels.length, 6);
  t.close();
});
