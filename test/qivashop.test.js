import test from 'node:test';
import assert from 'node:assert/strict';
import { quotePi, CHESTS, saleCfg } from '../server/game/qivaReserve.js';
import { tierFor, TIERS } from '../shared/tiers.js';
import { registerQivaShopRoutes } from '../server/game/qivaShopRoutes.js';

test('devis : arrondi vers le haut, marge incluse', () => {
  assert.equal(quotePi(10, 0.1, 0), 1);
  assert.ok(quotePi(10, 0.1, 0.05) > 1);
  assert.ok(quotePi(1, 0.00001, 0) >= 0.0001);
});
test('coffres QIVA croissants, avec deux petits paquets d’essai', () => {
  assert.equal(CHESTS.length, 7);
  assert.equal(CHESTS[0].qiva, 100);
  assert.deepEqual(CHESTS.slice(2).map((c) => c.id), ['q1', 'q2', 'q3', 'q4', 'q5']);
  for (let i = 1; i < CHESTS.length; i++) assert.ok(CHESTS[i].qiva > CHESTS[i - 1].qiva);
});
test('paliers de détention', () => {
  assert.equal(tierFor(50), null);
  assert.equal(tierFor(100).id, 'bronze');
  assert.equal(tierFor(2500).id, 'or');
  assert.equal(TIERS.length, 3);
});
test('ancienne conversion en pièces : coupée par défaut (le QIVA se joue directement)', () => {
  delete process.env.QIVA_SPEND_ENABLED;
  assert.equal(saleCfg().spendEnabled, false);
});

function fakeApp() {
  const routes = {};
  const reg = (m) => (path, ...h) => { routes[`${m} ${path}`] = h; };
  return { app: { get: reg('GET'), post: reg('POST') }, routes };
}
const call = async (h, req) => {
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  const chain = [...h]; let i = 0;
  const next = async () => { const f = chain[i++]; if (f) await f(req, res, next); };
  await next(); return res;
};

test('boutique : commande refusée si réserve insuffisante, spend refusé si coupé', async () => {
  process.env.PI_TESTNET_DISTRIBUTOR_SECRET = 'S-test'; process.env.PI_API_KEY = 'k';
  const supabase = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { pi_uid: 'u' } }) }) }) }) };
  const reserve = { configured: () => true, price: async () => ({ piPerQiva: 0.1, source: 'pool' }), snapshot: async () => ({ available: 3 }) };
  const { app, routes } = fakeApp();
  registerQivaShopRoutes(app, { supabase, requireAuth: (rq, rs, n) => n(), reserve });
  const r = await call(routes['POST /api/qiva/shop/orders'], { playerId: 'p1', body: { chestId: 'q1' } });
  assert.equal(r.code, 409); assert.equal(r.body.error, 'sold_out');
  const bad = await call(routes['POST /api/qiva/shop/orders'], { playerId: 'p1', body: { chestId: 'zz' } });
  assert.equal(bad.code, 400);
  const sp = await call(routes['POST /api/qiva/spend-coins'], { playerId: 'p1', body: { qiva: 5 } });
  assert.equal(sp.code, 403);
  const shop = await call(routes['GET /api/qiva/shop'], { playerId: 'p1' });
  assert.equal(shop.body.chests[0].soldOut, true);   // la réserve (3) ne couvre pas même le plus petit paquet (100)
});

test('prix : un pool aberrant est ignoré, un pool normal est suivi', async () => {
  const real = await import('@stellar/stellar-sdk');
  const { createReserve } = await import('../server/game/qivaReserve.js');
  process.env.PI_TESTNET_DISTRIBUTOR_SECRET = real.Keypair.random().secret(); process.env.QIVA_FIXED_PRICE = '0.1';
  const make = (a, b) => async () => ({ ...real, Keypair: real.Keypair, Asset: real.Asset,
    Horizon: { Server: class { liquidityPools() { return { forAssets: () => ({ call: async () => ({ records: [{ reserves: [{ asset: 'native', amount: String(a) }, { asset: 'QIVA:G', amount: String(b) }] }] }) }) }; } } } });
  const bad = await createReserve({ supabase: {}, loadSdk: make(48000, 600) }).price();
  assert.equal(bad.source, 'fixed_abnormal'); assert.equal(bad.piPerQiva, 0.1);
  const ok = await createReserve({ supabase: {}, loadSdk: make(60, 600) }).price();
  assert.equal(ok.source, 'pool'); assert.ok(Math.abs(ok.piPerQiva - 0.1) < 1e-9);
});

test('rééquilibrage : le plan ramène le prix vers la cible', async () => {
  const { createReserve } = await import('../server/game/qivaReserve.js');
  const r = createReserve({ supabase: {} });
  const plan = r.rebalancePlan({ testPi: 2893.331, qiva: 36.014 }, 0.1, 2000);
  assert.ok(plan.sell > 900 && plan.sell < 1100);
  assert.ok(plan.priceAfter > 0.09 && plan.priceAfter < 0.11);
  assert.ok(plan.expectedPi > 2700 && plan.expectedPi < 2900);
  const cap = r.rebalancePlan({ testPi: 2893.331, qiva: 36.014 }, 0.1, 100);
  assert.equal(cap.sell, 100);
});

test('coffres de pièces payés en QIVA : prix fixé par le serveur, refus si solde insuffisant', async () => {
  process.env.PI_TESTNET_DISTRIBUTOR_SECRET = 'S-test'; process.env.QIVA_SPEND_ENABLED = 'true';
  const calls = [];
  const supabase = { rpc: async (fn, args) => { calls.push([fn, args]); return fn === 'qiva_buy_coins' ? { data: [{ ok: args.p_qiva <= 5, reason: 'insufficient', balance: 5, coins: 1000 }] } : { data: 5 }; } };
  const { app, routes } = fakeApp();
  registerQivaShopRoutes(app, { supabase, requireAuth: (rq, rs, n) => n(), reserve: { configured: () => true } });
  const ok = await call(routes['POST /api/qiva/buy-chest'], { playerId: 'p1', body: { packId: 'c1' } });
  assert.equal(ok.body.ok, true); assert.equal(calls.at(-1)[1].p_qiva, 5); assert.equal(calls.at(-1)[1].p_coins, 1000);
  const no = await call(routes['POST /api/qiva/buy-chest'], { playerId: 'p2', body: { packId: 'c5' } });
  assert.equal(no.code, 400); assert.equal(no.body.error, 'insufficient');
  const bad = await call(routes['POST /api/qiva/buy-chest'], { playerId: 'p3', body: { packId: 'zz' } });
  assert.equal(bad.code, 400);
});
