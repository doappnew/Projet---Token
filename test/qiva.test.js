import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { cleanInputs, splitPool, validAddress, RANK_WEIGHTS, registerQivaRoutes } from '../server/game/qivaRoutes.js';
import { motoDaily } from '../shared/challenges.js';
import { replay } from '../shared/motoSim.js';
import { bot } from './moto.test.js';

test('adresses Pi : format G + 55 caractères base32', () => {
  assert.equal(validAddress('GBVY75W6' + 'A'.repeat(48)), true);
  assert.equal(validAddress('SBVY75W6' + 'A'.repeat(48)), false);   // une clé secrète est refusée
  assert.equal(validAddress('GBVY'), false);
  assert.equal(validAddress(null), false);
});

test('partage du lot : somme exacte, poids du classement = 100 %', () => {
  const sp = splitPool(5000, 100);
  assert.equal(sp.threshold + sp.ranking, 5000);
  assert.equal(RANK_WEIGHTS.reduce((a, b) => a + b, 0), 100);
  assert.ok(sp.perWinnerCap * 100 >= sp.threshold - 100);
});

test('commandes : refus des formes invalides, bornage de la direction', () => {
  assert.equal(cleanInputs('x'), null);
  assert.equal(cleanInputs([{ t: -1 }]), null);
  assert.equal(cleanInputs([{ t: 5 }, { t: 3 }]), null);
  assert.equal(cleanInputs([{ t: 1, s: 'a' }]), null);
  assert.deepEqual(cleanInputs([{ t: 1, s: 99, g: 1 }]), [{ t: 1, s: 20, g: true }]);
});

test('le parcours du jour est le même pour tous, et change selon le jour', () => {
  assert.deepEqual(motoDaily('2026-12-17'), motoDaily('2026-12-17'));
  const seeds = new Set(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].map((d) => motoDaily(d).seed));
  assert.ok(seeds.size > 1);
});

test('le rejeu serveur de commandes honnêtes gagne, des commandes vides ne gagnent pas', () => {
  const d = motoDaily('2026-12-17');
  const rec = [];
  bot(d.seed, d.level, rec);
  const honest = replay({ seed: d.seed, level: d.level, inputs: cleanInputs(rec) });
  assert.equal(honest.won, true);
  assert.equal(replay({ seed: d.seed, level: d.level, inputs: [] }).won, false);
});

// Mini base pour tester les routes : retrait refusé sans adresse, adresse invalide, course inconnue.
function fakeDb() {
  const tables = { qiva_wallets: [], challenge_runs: [] };
  const q = (t) => {
    const st = { f: [] };
    const api = {
      select: () => api, eq: (k, v) => { st.f.push((r) => r[k] === v); return api; },
      maybeSingle: async () => ({ data: tables[t].find((r) => st.f.every((f) => f(r))) || null, error: null }),
      upsert: async (row) => { tables[t].push(row); return { error: null }; },
    };
    return api;
  };
  return { from: q, rpc: async () => ({ data: [], error: null }) };
}
async function call(app, method, url, body) {
  const server = app.listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${url}`, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  } finally { server.close(); }
}
test('routes : adresse invalide, retrait sans adresse, course inconnue', async () => {
  const app = express(); app.use(express.json());
  registerQivaRoutes(app, { supabase: fakeDb(), requireAuth: (req, res, next) => { req.playerId = 'p1'; next(); } });
  assert.equal((await call(app, 'POST', '/api/qiva/address', { address: 'SABC' })).body.error, 'bad_address');
  process.env.PI_TESTNET_DISTRIBUTOR_SECRET = 'x';
  assert.equal((await call(app, 'POST', '/api/qiva/withdraw', { amount: 50 })).body.error, 'no_address');
  assert.equal((await call(app, 'POST', '/api/qiva/withdraw', { amount: -5 })).body.error, 'bad_amount');
  assert.equal((await call(app, 'POST', '/api/challenges/moto/abc/finish', { inputs: [] })).status, 404);
  delete process.env.PI_TESTNET_DISTRIBUTOR_SECRET;
});

import { registerAdminRoutes } from '../server/game/adminRoutes.js';
test('espace admin : refusé sans pseudo autorisé', async () => {
  const app = express();
  const db = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { pi_username: 'bob' } }) }) }) }) };
  registerAdminRoutes(app, { supabase: db, requireAuth: (req, res, next) => { req.playerId = 'p1'; next(); } });
  process.env.ADMIN_USERNAMES = 'alice';
  assert.equal((await call(app, 'GET', '/api/admin/summary')).status, 403);
  assert.equal((await call(app, 'GET', '/api/admin/me')).body.admin, false);
  process.env.ADMIN_USERNAMES = 'BOB';
  assert.equal((await call(app, 'GET', '/api/admin/me')).body.admin, true);
  delete process.env.ADMIN_USERNAMES;
});

test('Moto Rush : session de course payée sur le solde, on continue après un échec, le 3e échec la termine, une nouvelle se paie', async () => {
  const day = new Date().toISOString().slice(0, 10);
  const T = { challenge_runs: [], qiva_ledger: [{ player_id: 'p1', delta: 40, kind: 'adjust', ref: 'seed' }] };
  const bal = () => T.qiva_ledger.reduce((a, l) => a + l.delta, 0);
  let n = 0;
  const from = (t) => {
    const st = { f: [], op: 'select', rows: null, ord: null };
    const b = {
      select: () => b, eq: (k, v) => { st.f.push((r) => r[k] === v); return b; }, lt: (k, v) => { st.f.push((r) => r[k] < v); return b; }, gte: (k, v) => { st.f.push((r) => r[k] >= v); return b; },
      in: () => b, is: () => b, not: () => b, limit: () => b, order: () => { st.ord = true; return b; },
      insert: (r) => { st.op = 'insert'; st.rows = Array.isArray(r) ? r : [r]; return b; },
      single: () => { st.one = true; return b; }, maybeSingle: () => { st.one = true; return b; },
      then: (res, rej) => Promise.resolve((() => {
        const rows = T[t] || (T[t] = []);
        if (st.op === 'insert') { const out = st.rows.map((r) => { const x = { ...r }; if (t === 'challenge_runs') { x.id = `run${++n}`; x.status = 'active'; x.won = null; x.started_at = new Date(Date.now() + n).toISOString(); } rows.push(x); return x; }); return { data: st.one ? out[0] : out, error: null }; }
        const d = rows.filter((r) => st.f.every((f) => f(r)));
        return { data: st.one ? d[0] || null : d, error: null };
      })()).then(res, rej),
    };
    return b;
  };
  const rpc = async (name, a) => {
    if (name === 'qiva_spend') { if (bal() < a.p_amount) return { data: [{ ok: false, balance: bal() }], error: null }; T.qiva_ledger.push({ player_id: a.p_player, delta: -a.p_amount, kind: 'spend', ref: a.p_ref }); return { data: [{ ok: true, balance: bal() }], error: null }; }
    if (name === 'challenge_finish') { const r = T.challenge_runs.find((x) => x.id === a.p_run); r.status = 'finished'; r.won = a.p_won; return { data: [{ best: null }], error: null }; }
    return { data: [], error: null };
  };
  const app = express(); app.use(express.json());
  registerQivaRoutes(app, { supabase: { from, rpc }, requireAuth: (req, res, next) => { req.playerId = 'p1'; next(); } });
  const fail = async (id) => (await call(app, 'POST', `/api/challenges/moto/${id}/finish`, { inputs: [] })).body;
  const s1 = await call(app, 'POST', '/api/challenges/moto/start');
  assert.equal(s1.status, 201); const price = s1.body.charged; assert.ok(price >= 10 && price <= 20); assert.equal(bal(), 40 - price);   // le prix dépend du niveau du jour
  assert.equal((await fail(s1.body.runId)).sessionFails, 1);
  const s2 = await call(app, 'POST', '/api/challenges/moto/start');
  assert.equal(s2.body.charged, 0); assert.equal(bal(), 40 - price);                  // même pack : rien à payer
  assert.equal((await fail(s2.body.runId)).sessionFails, 2);
  const s3 = await call(app, 'POST', '/api/challenges/moto/start');
  assert.equal(s3.body.charged, 0);
  const f3 = await fail(s3.body.runId);
  assert.equal(f3.sessionLost, true); assert.equal(f3.sessionOpen, false);       // 3e échec : pack brûlé
  const s4 = await call(app, 'POST', '/api/challenges/moto/start');
  assert.equal(s4.body.charged, price); assert.equal(bal(), 40 - 2 * price);                  // nouveau pack, payé sur le solde
  await fail(s4.body.runId);
  T.qiva_ledger.length = 0; T.qiva_ledger.push({ player_id: 'p1', delta: 3, kind: 'adjust', ref: 's' });
  for (const id of ['x']) void id;
  const s5 = await call(app, 'POST', '/api/challenges/moto/start');
  assert.equal(s5.status, 201);                                               // pack en cours (1 échec) : pas de nouveau paiement
  assert.equal(s5.body.charged, 0);
  assert.ok(day);
  // une autre course, au choix : son propre prix, sa propre session, pas de classement
  T.qiva_ledger.push({ player_id: 'p1', delta: 100, kind: 'adjust', ref: 'more' });
  const dl = motoDaily(day).level, other = dl === 5 ? 4 : 5;
  const before = bal();
  const so = await call(app, 'POST', '/api/challenges/moto/start', { level: other });
  assert.equal(so.status, 201); assert.equal(so.body.charged, 20); assert.equal(so.body.daily, false); assert.equal(bal(), before - 20);
  assert.equal((await call(app, 'POST', '/api/challenges/moto/start', { level: 9 })).status, 400);
  const ff = await fail(so.body.runId); assert.equal(ff.daily, false); assert.equal(ff.sessionFails, 1);
});
