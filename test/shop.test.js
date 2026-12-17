import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import crypto from 'node:crypto';
import { createFake } from './fakeSupabase.js';
import { registerShopRoutes, PACKS } from '../server/game/shopRoutes.js';

const uid = () => crypto.randomUUID();

// Faux serveur Pi : garde l'état des paiements comme l'API réelle
function setup({ key = 'k' } = {}) {
  const alice = { id: uid(), username: 'alice', pi_uid: 'pi-alice' }, bob = { id: uid(), username: 'bob', pi_uid: 'pi-bob' }, mail = { id: uid(), username: 'mail', pi_uid: null };
  const fake = createFake({ players: [alice, bob, mail] });
  const pay = {}; const calls = [];
  const piFetch = async (url, opts) => {
    const path = url.replace('https://api.minepi.com/v2', ''); calls.push(`${opts.method} ${path}`);
    assert.match(opts.headers.Authorization, /^Key /);
    const m = path.match(/^\/payments\/([^/]+)(\/approve|\/complete)?$/); const p = pay[m[1]];
    if (!p) return { ok: false, status: 404, json: async () => ({ error: 'payment_not_found' }) };
    if (m[2] === '/approve') { p.status.developer_approved = true; p.status.transaction_verified = true; p.transaction = { txid: 'tx-' + m[1] }; }
    if (m[2] === '/complete') { if (p.status.developer_completed) return { ok: false, status: 400, json: async () => ({ error: 'already_completed' }) }; p.status.developer_completed = true; }
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(p)) };
  };
  const app = express(); app.use(express.json());
  const requireAuth = (req, res, next) => { req.playerId = req.get('x-player'); req.playerId ? next() : res.status(401).json({ error: 'unauthorized' }); };
  registerShopRoutes(app, { supabase: fake, requireAuth, piFetch, apiKey: () => key });
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const call = async (p, method, path, body) => {
        const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-player': p.id }, body: body ? JSON.stringify(body) : undefined });
        return { status: r.status, body: await r.json() };
      };
      const newPayment = (id, player, o, over = {}) => { pay[id] = { identifier: id, user_uid: player.pi_uid, amount: o.body.amountPi, metadata: { orderId: o.body.orderId }, status: { developer_approved: false, transaction_verified: false, developer_completed: false, cancelled: false, user_cancelled: false }, transaction: null, ...over }; };
      resolve({ fake, alice, bob, mail, call, pay, calls, newPayment, close: () => server.close() });
    });
  });
}

test('achat complet : le serveur fixe le montant, vérifie auprès de Pi, crédite une seule fois', async () => {
  const t = await setup();
  const pk = PACKS[1];
  const o = await t.call(t.alice, 'POST', '/api/shop/orders', { packId: pk.id, amountPi: 0.0001, coins: 999999 }); // valeurs du client ignorées
  assert.equal(o.status, 201); assert.equal(o.body.amountPi, pk.pi);
  t.newPayment('pay-aaaa-0001', t.alice, o);
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/approve', { paymentId: 'pay-aaaa-0001' })).status, 200);
  assert.equal(t.fake.db.pi_orders[0].status, 'approved');
  const c = await t.call(t.alice, 'POST', '/api/shop/payments/complete', { paymentId: 'pay-aaaa-0001' });
  assert.equal(c.status, 200); assert.equal(c.body.credited, true); assert.equal(c.body.coins, 120 + pk.coins);
  // doublon (rappel de Pi, double clic) : aucun nouveau crédit
  const c2 = await t.call(t.alice, 'POST', '/api/shop/payments/complete', { paymentId: 'pay-aaaa-0001' });
  assert.equal(c2.status, 200); assert.equal(c2.body.credited, false); assert.equal(c2.body.coins, 120 + pk.coins);
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/approve', { paymentId: 'pay-aaaa-0001' })).body.error, 'already_paid');
  t.close();
});

test('fraudes : pack inconnu, paiement d’un autre joueur, montant différent, compte sans Pi, pas de clé', async () => {
  const t = await setup();
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/orders', { packId: 'gratuit' })).status, 400);
  assert.equal((await t.call(t.mail, 'POST', '/api/shop/orders', { packId: PACKS[0].id })).body.error, 'pi_account_required');
  const o = await t.call(t.alice, 'POST', '/api/shop/orders', { packId: PACKS[0].id });
  // bob essaie d'utiliser la commande d'alice
  t.newPayment('pay-bob-00001', t.bob, o);
  assert.equal((await t.call(t.bob, 'POST', '/api/shop/payments/approve', { paymentId: 'pay-bob-00001' })).body.error, 'payment_mismatch');
  // alice paie un montant plus faible que celui de la commande
  t.newPayment('pay-low-00001', t.alice, o, { amount: 0.01 });
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/approve', { paymentId: 'pay-low-00001' })).body.error, 'payment_mismatch');
  // paiement inexistant chez Pi
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/complete', { paymentId: 'pay-none-0001' })).status, 502);
  // paiement non vérifié sur la blockchain : pas de crédit
  t.newPayment('pay-new-00001', t.alice, o);
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/complete', { paymentId: 'pay-new-00001' })).body.error, 'payment_not_ready');
  assert.equal(t.fake.db.aqua_wallets.length, 0);
  t.close();
  const t2 = await setup({ key: '' });
  assert.equal((await t2.call(t2.alice, 'POST', '/api/shop/orders', { packId: PACKS[0].id })).body.error, 'pi_not_configured');
  t2.close();
});

test('paiement resté en suspens : terminé à la reconnexion, ou annulé', async () => {
  const t = await setup();
  const o = await t.call(t.alice, 'POST', '/api/shop/orders', { packId: PACKS[0].id });
  t.newPayment('pay-inc-00001', t.alice, o, { status: { developer_approved: true, transaction_verified: true, developer_completed: false, cancelled: false, user_cancelled: false }, transaction: { txid: 'tx-1' } });
  const r = await t.call(t.alice, 'POST', '/api/shop/payments/incomplete', { paymentId: 'pay-inc-00001' });
  assert.equal(r.status, 200); assert.equal(r.body.credited, true);
  const o2 = await t.call(t.alice, 'POST', '/api/shop/orders', { packId: PACKS[0].id });
  t.newPayment('pay-can-00001', t.alice, o2, { status: { cancelled: true } });
  assert.equal((await t.call(t.alice, 'POST', '/api/shop/payments/incomplete', { paymentId: 'pay-can-00001' })).body.cancelled, true);
  assert.equal(t.fake.db.pi_orders[1].status, 'cancelled');
  t.close();
});
