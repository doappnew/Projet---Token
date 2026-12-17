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
