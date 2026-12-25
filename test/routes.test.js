import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import crypto from 'node:crypto';
import { createFake } from './fakeSupabase.js';
import { registerGameRoutes } from '../server/game/routes.js';

process.env.QUIZ_QIVA = '0';   // les anciens tests jouent sans payer ; le paiement a ses propres tests plus bas
const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);

function setup() {
  const questions = [];
  for (const cat of ['afrique', 'crypto']) {
    for (let i = 0; i < 12; i++) {
      questions.push({
        id: uid(), category: cat, level: ['debutant', 'intermediaire', 'avance', 'expert'][i % 4], status: 'publiee',
        question: `${cat} ${i} ?`, options: ['A', 'B', 'C', 'D'], correct_index: i % 4, explanation: `Explication ${cat} ${i}`, source_url: 'https://example.org',
      });
    }
  }
  const mkPlayer = (name) => ({ id: uid(), username: name, xp: 0, xp_today: 0, xp_today_date: today() });
  const alice = mkPlayer('alice'); const bob = mkPlayer('bob');
  const fake = createFake({ questions, players: [alice, bob] });
  const app = express();
  app.use(express.json());
  const requireAuth = (req, res, next) => { req.playerId = req.get('x-player'); req.playerId ? next() : res.status(401).json({ error: 'unauthorized' }); };
  registerGameRoutes(app, { supabase: fake, requireAuth });
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const call = async (player, method, path, body) => {
        // Un humain met plus de 0,8 s à répondre : on vieillit la question de 3 s, sauf si le test veut tester la triche (fast: true).
        const m = path.match(/^\/api\/game\/([0-9a-f-]{36})\/answer$/i);
        if (m && body && !body.fast) {
          const row = fake.db.game_answers.find((a) => a.game_id === m[1] && a.position === body.position && !a.answered_at);
          if (row && new Date(row.served_at).getTime() > Date.now() - 3000) row.served_at = new Date(Date.now() - 3000).toISOString();
        }
        const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-player': player.id }, body: body ? JSON.stringify(body) : undefined });
        return { status: r.status, body: await r.json() };
      };
      resolve({ fake, alice, bob, call, questions, close: () => server.close() });
    });
  });
}

// Trouve l'index affiché de la bonne réponse en lisant la base (le client, lui, ne le connaît pas).
const displayedCorrect = (fake, gameId, position) => {
  const row = fake.db.game_answers.find((a) => a.game_id === gameId && a.position === position);
  const q = fake.db.questions.find((x) => x.id === row.question_id);
  return row.option_order.indexOf(q.correct_index);
};

test('la question envoyée ne contient jamais la bonne réponse', async () => {
  const t = await setup();
  const r = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  assert.equal(r.status, 201);
  const json = JSON.stringify(r.body);
  assert.ok(!('correct_index' in r.body.question) && !json.includes('Explication') && !json.includes('correctIndex'));
  assert.equal(r.body.question.options.length, 4);
  t.close();
});

test('partie solo complète : score et XP calculés par le serveur', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  const gameId = s.body.gameId;
  let last;
  for (let pos = 1; pos <= 10; pos++) {
    const good = displayedCorrect(t.fake, gameId, pos);
    // le client envoie aussi des champs truqués : le serveur doit les ignorer
    last = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: pos, choice: good, score: 99999, xp: 99999, correct: true, elapsedMs: 1 });
    assert.equal(last.status, 200);
    assert.equal(last.body.correct, true);
    assert.equal(last.body.correctIndex, good);
  }
  assert.equal(last.body.finished, true);
  assert.equal(last.body.result.correct, 10);
  assert.ok(last.body.result.score >= 1000 && last.body.result.score <= 1500);
  const expectedXp = t.fake.db.questions.filter((q) => q.category === 'afrique')
    .filter((q) => t.fake.db.game_answers.some((a) => a.question_id === q.id))
    .reduce((n, q) => n + { debutant: 10, intermediaire: 15, avance: 20, expert: 30 }[q.level], 0);
  assert.equal(last.body.result.xpEarned, expectedXp);
  assert.equal(t.alice.xp, expectedXp);
  t.close();
});

test('tricherie : répondre deux fois, sauter une question, partie d’un autre joueur, valeurs invalides', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'crypto', mode: 'solo' });
  const gameId = s.body.gameId;
  const good = displayedCorrect(t.fake, gameId, 1);
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 1, choice: good })).status, 200);
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 1, choice: good })).status, 409); // déjà répondu
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 5, choice: 0 })).status, 404); // question jamais servie
  assert.equal((await t.call(t.bob, 'POST', `/api/game/${gameId}/answer`, { position: 2, choice: 0 })).status, 404); // partie d'un autre
  for (const bad of [{ position: 2, choice: 9 }, { position: 2, choice: 'x' }, { position: 'a', choice: 0 }, { position: 2.5, choice: 0 }]) {
    assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, bad)).status, 400);
  }
  assert.equal((await t.call(t.alice, 'POST', '/api/game/start', { category: 'inconnue', mode: 'solo' })).status, 400);
  assert.equal((await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'defi_jour' })).status, 400);
  assert.equal(t.alice.xp, 0); // rien n'est attribué avant la fin de la partie
  t.close();
});

test('réponse hors délai : comptée fausse même si le choix est bon', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  const gameId = s.body.gameId;
  const row = t.fake.db.game_answers.find((a) => a.game_id === gameId && a.position === 1);
  row.served_at = new Date(Date.now() - 60_000).toISOString(); // question servie il y a 60 s
  const r = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 1, choice: displayedCorrect(t.fake, gameId, 1) });
  assert.equal(r.body.correct, false);
  assert.equal(r.body.timedOut, true);
  t.close();
});

test('survie : la partie s’arrête à la 3e erreur', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'survie' });
  const gameId = s.body.gameId;
  assert.equal(s.body.lives, 3);
  let last;
  for (let pos = 1; pos <= 3; pos++) {
    const wrong = (displayedCorrect(t.fake, gameId, pos) + 1) % 4;
    last = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: pos, choice: wrong });
  }
  assert.equal(last.body.finished, true);
  assert.equal(last.body.result.reason, 'vies');
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 4, choice: 0 })).status, 409);
  t.close();
});

test('défi du jour par niveau : une tentative par niveau, indépendante du défi mixte', async () => {
  const t = await setup();
  const mixed = await t.call(t.alice, 'POST', '/api/game/daily/start');
  assert.equal(mixed.status, 201);
  const lv = t.fake.db.questions.find((q) => q.level)?.level;
  const r1 = await t.call(t.alice, 'POST', '/api/game/daily/start', { level: lv });
  if (r1.status === 201) {
    const g = t.fake.db.games.find((x) => x.id === r1.body.gameId);
    assert.equal(g.level, lv);
    assert.ok(g.question_ids.every((id) => t.fake.db.questions.find((q) => q.id === id).level === lv));
    assert.equal((await t.call(t.alice, 'POST', '/api/game/daily/start', { level: lv })).status, 409);
  } else assert.equal(r1.body.error, 'not_enough_questions');
  assert.equal((await t.call(t.alice, 'POST', '/api/game/daily/start', { level: 'bidon' })).status, 409); // « bidon » retombe sur le défi mixte déjà joué
  t.close();
});

test('défi du jour : mêmes questions pour tous, une seule tentative, XP doublée', async () => {
  const t = await setup();
  const before = await t.call(t.alice, 'GET', '/api/game/daily');
  assert.equal(before.body.played, false);
  const a = await t.call(t.alice, 'POST', '/api/game/daily/start');
  assert.equal(a.status, 201);
  const b = await t.call(t.bob, 'POST', '/api/game/daily/start');
  const ga = t.fake.db.games.find((g) => g.id === a.body.gameId);
  const gb = t.fake.db.games.find((g) => g.id === b.body.gameId);
  assert.deepEqual(ga.question_ids, gb.question_ids);
  assert.equal(ga.question_ids.length, 10);
  assert.equal((await t.call(t.alice, 'POST', '/api/game/daily/start')).status, 409);
  assert.equal((await t.call(t.alice, 'GET', '/api/game/daily')).body.played, true);

  let last;
  for (let pos = 1; pos <= 10; pos++) {
    last = await t.call(t.alice, 'POST', `/api/game/${a.body.gameId}/answer`, { position: pos, choice: displayedCorrect(t.fake, a.body.gameId, pos) });
  }
  const base = ga.question_ids.reduce((n, id) => n + { debutant: 10, intermediaire: 15, avance: 20, expert: 30 }[t.fake.db.questions.find((q) => q.id === id).level], 0);
  assert.equal(last.body.result.xpEarned, Math.min(600, base * 2));
  t.close();
});

test('plafond quotidien : l’XP au-delà de 600 n’est pas accordée', async () => {
  const t = await setup();
  t.alice.xp_today = 590;
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  let last;
  for (let pos = 1; pos <= 10; pos++) last = await t.call(t.alice, 'POST', `/api/game/${s.body.gameId}/answer`, { position: pos, choice: displayedCorrect(t.fake, s.body.gameId, pos) });
  assert.equal(last.body.result.xpEarned, 10);
  assert.equal(last.body.result.xpCapped, true);
  t.close();
});

test('classements, récompenses, missions et stats reflètent l’historique réel', async () => {
  const t = await setup();
  const empty = await t.call(t.alice, 'GET', '/api/game/rewards');
  assert.ok(empty.body.badges.every((b) => !b.earned));
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  for (let pos = 1; pos <= 10; pos++) await t.call(t.alice, 'POST', `/api/game/${s.body.gameId}/answer`, { position: pos, choice: displayedCorrect(t.fake, s.body.gameId, pos) });
  const rewards = await t.call(t.alice, 'GET', '/api/game/rewards');
  const got = Object.fromEntries(rewards.body.badges.map((b) => [b.id, b.earned]));
  assert.equal(got.premiere_partie, true);
  assert.equal(got.sans_faute, true);
  assert.equal(got.explorateur, false);
  assert.equal(got.defi_du_jour, false);
  const m = await t.call(t.alice, 'GET', '/api/game/missions');
  assert.deepEqual(m.body.missions.map((x) => [x.id, x.value, x.done]), [['repondre_10', 10, true], ['deux_categories', 1, false], ['finir_partie', 1, true]]);
  const st = await t.call(t.alice, 'GET', '/api/game/stats');
  assert.equal(st.body.games, 1); assert.equal(st.body.answered, 10); assert.equal(st.body.accuracy, 100);
  const lb = await t.call(t.bob, 'GET', '/api/game/leaderboard?period=week');
  assert.equal(lb.body.players[0].username, 'alice');
  assert.equal(lb.body.players[0].me, false);
  assert.ok(!JSON.stringify(lb.body).includes(t.alice.id)); // aucun identifiant interne exposé
  t.close();
});

test('anti-triche : réponse trop rapide ou onglet quitté = bonne réponse sans XP ni score', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  const gameId = s.body.gameId;
  // 1) réponse juste en quelques millisecondes : impossible pour un humain
  const r1 = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 1, choice: displayedCorrect(t.fake, gameId, 1), fast: true });
  assert.equal(r1.body.correct, true);
  assert.equal(r1.body.flag, 'trop_rapide');
  assert.equal(r1.body.gainedXp, 0);
  assert.equal(r1.body.gainedScore, 0);
  // 2) réponse juste après avoir quitté l'onglet 5 s
  const r2 = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 2, choice: displayedCorrect(t.fake, gameId, 2), awayMs: 5000 });
  assert.equal(r2.body.flag, 'onglet_quitte');
  assert.equal(r2.body.gainedXp, 0);
  // 3) réponse normale : récompensée
  const r3 = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 3, choice: displayedCorrect(t.fake, gameId, 3), awayMs: 0 });
  assert.equal(r3.body.flag, null);
  assert.ok(r3.body.gainedXp > 0 && r3.body.gainedScore >= 100);
  // fin de partie : seules les réponses non suspectes comptent pour le score et l'XP
  let last = r3;
  for (let pos = 4; pos <= 10; pos++) last = await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: pos, choice: displayedCorrect(t.fake, gameId, pos) });
  assert.equal(last.body.result.correct, 10);
  const rows = t.fake.db.game_answers.filter((a) => a.game_id === gameId && !a.flag);
  const expectedXp = rows.reduce((n, a) => n + { debutant: 10, intermediaire: 15, avance: 20, expert: 30 }[t.fake.db.questions.find((q) => q.id === a.question_id).level], 0);
  assert.equal(last.body.result.xpEarned, expectedXp);
  assert.equal(rows.length, 8);
  // un client qui annonce awayMs négatif ou absurde ne peut rien gagner
  t.close();
});

test('Quiz payant : 1 QIVA par question, refus sans QIVA, la partie va jusqu’au bout même après des erreurs', async () => {
  process.env.QUIZ_QIVA = '1';
  try {
    const t = await setup();
    const bal = (p) => t.fake.db.qiva_ledger.filter((l) => l.player_id === p.id).reduce((a, l) => a + l.delta, 0);
    const no = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
    assert.equal(no.status, 409); assert.equal(no.body.error, 'not_enough_coins');
    t.fake.db.qiva_ledger.push({ player_id: t.alice.id, delta: 20, kind: 'adjust', ref: 'seed:a' });
    const st = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
    assert.equal(st.status, 201); assert.equal(bal(t.alice), 19);
    let d = st; let pos = 1;
    while (true) {
      const wrong = (displayedCorrect(t.fake, st.body.gameId, pos) + 1) % 4;   // il se trompe à chaque question
      d = await t.call(t.alice, 'POST', `/api/game/${st.body.gameId}/answer`, { position: pos, choice: wrong });
      assert.equal(d.status, 200);
      if (d.body.finished) break;
      pos += 1;
    }
    assert.equal(pos, 10);                 // les 10 questions sont jouées malgré les erreurs
    assert.equal(bal(t.alice), 10);        // 10 QIVA dépensés au total
    assert.equal(d.body.result.trophies, 0);
    // plus assez de QIVA en cours de route : la partie se termine proprement
    t.fake.db.qiva_ledger.push({ player_id: t.bob.id, delta: 2, kind: 'adjust', ref: 'seed:b' });
    const s2 = await t.call(t.bob, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
    const a1 = await t.call(t.bob, 'POST', `/api/game/${s2.body.gameId}/answer`, { position: 1, choice: displayedCorrect(t.fake, s2.body.gameId, 1) });
    assert.equal(a1.body.finished, false); assert.equal(a1.body.score > 0, true);
    const a2 = await t.call(t.bob, 'POST', `/api/game/${s2.body.gameId}/answer`, { position: 2, choice: displayedCorrect(t.fake, s2.body.gameId, 2) });
    assert.equal(a2.body.finished, true); assert.equal(a2.body.result.reason, 'qiva'); assert.equal(bal(t.bob), 0);
    t.close();
  } finally { process.env.QUIZ_QIVA = '0'; }
});

test('catalogue de 60+ questions : une question déjà servie ne revient jamais ; petit catalogue : on recycle les plus anciennes', async () => {
  const t = await setup();
  // Petit catalogue (12 questions « afrique ») : après 10 vues, une nouvelle partie reste possible (les plus anciennes reviennent)
  const small1 = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  assert.equal(small1.status, 201);
  const sg = t.fake.db.games.find((g) => g.id === small1.body.gameId);
  sg.question_ids.forEach((id, i) => { if (!t.fake.db.game_answers.find((a) => a.game_id === sg.id && a.question_id === id)) t.fake.db.game_answers.push({ game_id: sg.id, position: i + 1, question_id: id, option_order: [0, 1, 2, 3], served_at: new Date().toISOString() }); });
  const small2 = await t.call(t.alice, 'POST', '/api/game/start', { category: 'afrique', mode: 'solo' });
  assert.equal(small2.status, 201);
  // Grand catalogue : on ajoute 60 questions « histoire », puis la règle devient stricte
  for (let i = 0; i < 62; i++) t.fake.db.questions.push({ id: uid(), category: 'histoire', level: 'avance', status: 'publiee', question: `h ${i} ?`, options: ['A', 'B', 'C', 'D'], correct_index: 0, explanation: 'e', source_url: 'https://example.org' });
  const seenIds = new Set();
  const gid = uid(); t.fake.db.games.push({ id: gid, player_id: t.alice.id, question_ids: [], status: 'terminee', started_at: new Date().toISOString() });
  for (let round = 0; round < 6; round++) {
    const { data: ids } = await t.fake.rpc('pick_questions', { p_category: 'histoire', p_player: t.alice.id, p_count: 10 });
    assert.equal(ids.length, 10);
    ids.forEach((id, i) => { assert.ok(!seenIds.has(id), 'question revue'); seenIds.add(id); t.fake.db.game_answers.push({ game_id: gid, position: round * 10 + i + 1, question_id: id, option_order: [0, 1, 2, 3], served_at: new Date().toISOString() }); });
  }
  assert.equal(seenIds.size, 60);
  const cats = await t.call(t.alice, 'GET', '/api/game/categories');
  assert.equal(cats.body.categories.find((c) => c.id === 'histoire').questions, 2);
  const last = await t.call(t.alice, 'POST', '/api/game/start', { category: 'histoire', mode: 'solo' });
  assert.equal(last.status, 409);
  assert.equal(last.body.error, 'not_enough_questions');
  // Bob n'a rien vu : il joue normalement
  assert.equal((await t.call(t.bob, 'POST', '/api/game/start', { category: 'histoire', mode: 'solo' })).status, 201);
  t.close();
});

test('le temps d’une question démarre au clic « Question suivante » (une seule fois, jamais pour une question déjà répondue)', async () => {
  const t = await setup();
  const s = await t.call(t.alice, 'POST', '/api/game/start', { category: 'crypto', mode: 'solo' });
  const gameId = s.body.gameId;
  await t.call(t.alice, 'POST', `/api/game/${gameId}/answer`, { position: 1, choice: displayedCorrect(t.fake, gameId, 1) });
  // l'explication est lue pendant 10 s : le serveur a déjà envoyé la question 2 il y a 10 s
  const row = t.fake.db.game_answers.find((a) => a.game_id === gameId && a.position === 2);
  row.served_at = new Date(Date.now() - 10_000).toISOString();
  const r1 = await t.call(t.alice, 'POST', `/api/game/${gameId}/ready`, { position: 2 });
  const lvl = t.fake.db.questions.find((x) => x.id === row.question_id).level;
  assert.equal(r1.status, 200); assert.equal(r1.body.seconds, { debutant: 15, intermediaire: 14, avance: 12, expert: 12 }[lvl]); // temps complet du niveau, malgré les 10 s de lecture
  const first = row.served_at;
  row.served_at = new Date(Date.now() - 10_000).toISOString(); // un second appel ne doit rien redonner
  const r2 = await t.call(t.alice, 'POST', `/api/game/${gameId}/ready`, { position: 2 });
  assert.ok(r2.body.seconds <= r1.body.seconds - 9 && r2.body.seconds >= r1.body.seconds - 10, `seconds=${r2.body.seconds}`);
  assert.notEqual(first, undefined);
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/ready`, { position: 1 })).status, 409); // déjà répondue
  assert.equal((await t.call(t.alice, 'POST', `/api/game/${gameId}/ready`, { position: 7 })).status, 404);
  assert.equal((await t.call(t.bob, 'POST', `/api/game/${gameId}/ready`, { position: 2 })).status, 404);
  t.close();
});
