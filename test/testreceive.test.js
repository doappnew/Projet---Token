import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTestReceive, safeError, amountFromEnv, MAX_AMOUNT, NETWORK } from '../server/game/testReceive.js';

// Dépôt en mémoire qui reproduit les règles de la fonction SQL reserve_test_receive.
function memRepo({ max = 5, open = true } = {}) {
  const claims = []; const events = [];
  return {
    claims, events,
    async counts() { return { open, max, taken: claims.filter((c) => c.status !== 'echoue').length }; },
    async mine(u) { return claims.find((c) => c.user_id === u && c.status !== 'echoue') || null; },
    async reserve(u, piUid, amount) {
      if (!open) return { ok: false, reason: 'closed' };
      if (claims.some((c) => c.user_id === u && c.status !== 'echoue')) return { ok: false, reason: 'already' };
      if (claims.filter((c) => c.status !== 'echoue').length >= max) return { ok: false, reason: 'full' };
      if (claims.some((c) => ['reserve', 'envoi'].includes(c.status))) return { ok: false, reason: 'busy' };
      const c = { id: crypto.randomUUID(), user_id: u, pi_uid: piUid, amount_pi: amount, status: 'reserve', payment_id: null, txid: null, error_code: null, updated_at: Date.now() };
      claims.push(c); return { ok: true, reason: 'ok', claim_id: c.id };
    },
    async get(id) { return claims.find((c) => c.id === id); },
    async update(id, patch) { Object.assign(claims.find((c) => c.id === id), patch, { updated_at: 0 }); },
    async event(id, step, code) { events.push({ id, step, code }); },
    async stuck() { return claims.filter((c) => ['reserve', 'envoi', 'envoye'].includes(c.status)); },
  };
}

const ENV_ON = { TEST_RECEIVE_ENABLED: '1', PI_API_KEY: 'k', WALLET_PRIVATE_SEED: 's' };
function setup({ env = ENV_ON, repo = memRepo(), payment = {}, sendImpl, completeImpl } = {}) {
  const calls = { create: [], cancel: [], complete: [], send: [] };
  let n = 0;
  const pi = {
    async createPayment(a) { calls.create.push(a); return { identifier: `pay${++n}`, network: NETWORK, to_address: 'GDEST', from_address: 'GAPP', ...payment }; },
    async getPayment(id) { return { identifier: id, to_address: 'GDEST', transaction: null }; },
    async complete(id, txid) { calls.complete.push([id, txid]); if (completeImpl) return completeImpl(); return {}; },
    async cancel(id) { calls.cancel.push(id); return {}; },
  };
  const chain = { address: () => 'GAPP', async send(a) { calls.send.push(a); return sendImpl ? sendImpl() : { hash: 'tx1' }; } };
  const tr = createTestReceive({ repo, pi, chain, env, log: () => {} });
  return { tr, repo, calls };
}
const user = (i = 1) => ({ id: `u${i}`, pi_uid: `pi${i}` });

test('succès complet : place réservée, A2U créé, envoi, finalisation', async () => {
  const { tr, repo, calls } = setup();
  const r = await tr.run(user());
  assert.equal(r.ok, true); assert.equal(r.status, 'complete'); assert.equal(r.txid, 'tx1');
  assert.equal(repo.claims[0].status, 'complete');
  assert.equal(calls.create[0].uid, 'pi1');                      // uid issu du compte, pas du navigateur
  assert.equal(calls.create[0].metadata.type, 'test_receive');
  assert.equal(calls.send[0].memo, 'pay1'); assert.equal(calls.send[0].amount, 0.1); assert.equal(calls.send[0].to, 'GDEST');
  assert.deepEqual(calls.complete[0], ['pay1', 'tx1']);
});

test('place déjà prise : un compte ne reçoit qu\'une seule fois', async () => {
  const { tr, calls } = setup();
  assert.equal((await tr.run(user())).ok, true);
  const r = await tr.run(user());
  assert.equal(r.ok, false); assert.equal(r.error, 'already'); assert.equal(calls.send.length, 1);
});

test('complet à 5 : le sixième est refusé', async () => {
  const { tr, calls } = setup();
  for (let i = 1; i <= 5; i++) assert.equal((await tr.run(user(i))).ok, true);
  const r = await tr.run(user(6));
  assert.equal(r.error, 'full'); assert.equal(calls.send.length, 5);
  assert.equal((await tr.status('u6')).remaining, 0);
});

test('fonction désactivée par défaut, ou sans clé / sans phrase secrète', async () => {
  for (const env of [{}, { TEST_RECEIVE_ENABLED: '1' }, { TEST_RECEIVE_ENABLED: '1', PI_API_KEY: 'k' }, { PI_API_KEY: 'k', WALLET_PRIVATE_SEED: 's' }]) {
    const { tr, calls } = setup({ env });
    assert.equal(tr.enabled(), false);
    const r = await tr.run(user()); assert.equal(r.error, 'disabled'); assert.equal(calls.create.length, 0);
  }
});

test('réseau non Testnet refusé : paiement annulé, place libérée, rien envoyé', async () => {
  const { tr, repo, calls } = setup({ payment: { network: 'Pi Network' } });
  const r = await tr.run(user());
  assert.equal(r.error, 'not_testnet'); assert.deepEqual(calls.cancel, ['pay1']); assert.equal(calls.send.length, 0);
  assert.equal(repo.claims[0].status, 'echoue');
  assert.equal((await tr.status('u1')).remaining, 5);
});

test('portefeuille différent : échec sûr, rien envoyé', async () => {
  const { tr, calls } = setup({ payment: { from_address: 'GOTHER' } });
  const r = await tr.run(user()); assert.equal(r.error, 'wallet_mismatch'); assert.equal(calls.send.length, 0); assert.equal(calls.cancel.length, 1);
});

test('échec sûr à l\'envoi : paiement annulé, place libérée, le pionnier peut réessayer', async () => {
  let fail = true;
  const { tr, repo, calls } = setup({ sendImpl: () => { if (fail) throw safeError('rejected_tx_bad_seq'); return { hash: 'tx9' }; } });
  const r = await tr.run(user());
  assert.equal(r.status, 'echoue'); assert.equal(calls.cancel.length, 1); assert.equal(repo.claims[0].status, 'echoue');
  fail = false;
  assert.equal((await tr.run(user())).ok, true);
});

test('résultat incertain : « a_verifier », aucun renvoi, aucune annulation', async () => {
  const { tr, repo, calls } = setup({ sendImpl: () => { throw new Error('ETIMEDOUT'); } });
  const r = await tr.run(user());
  assert.equal(r.status, 'a_verifier'); assert.equal(repo.claims[0].status, 'a_verifier');
  assert.equal(calls.cancel.length, 0); assert.equal(calls.send.length, 1);
  await tr.recover(); assert.equal(calls.send.length, 1);       // la reprise ne renvoie jamais
  assert.equal((await tr.run(user())).error, 'already');         // la place reste prise
});

test('finalisation idempotente : already_completed = succès', async () => {
  const { tr, repo } = setup({ completeImpl: () => { throw Object.assign(new Error('already_completed'), { code: 'already_completed' }); } });
  const r = await tr.run(user()); assert.equal(r.status, 'complete'); assert.equal(repo.claims[0].status, 'complete');
});

test('finalisation impossible : reste « envoye », puis la reprise finalise sans renvoyer', async () => {
  let ok = false;
  const { tr, repo, calls } = setup({ completeImpl: () => { if (!ok) throw new Error('pi_500'); return {}; } });
  const r = await tr.run(user()); assert.equal(r.status, 'envoye'); assert.equal(repo.claims[0].status, 'envoye');
  ok = true; await tr.recover();
  assert.equal(repo.claims[0].status, 'complete'); assert.equal(calls.send.length, 1);
});

test('reprise : « envoi » sans txid → a_verifier ; « reserve » → echoue', async () => {
  const { tr, repo, calls } = setup();
  repo.claims.push({ id: 'c1', user_id: 'x', pi_uid: 'p', amount_pi: 0.1, status: 'envoi', payment_id: 'payX', txid: null, updated_at: 0 });
  await tr.recover();
  assert.equal(repo.claims[0].status, 'a_verifier'); assert.equal(calls.send.length, 0);
  repo.claims.length = 0;
  repo.claims.push({ id: 'c2', user_id: 'y', pi_uid: 'p', amount_pi: 0.1, status: 'reserve', payment_id: null, txid: null, updated_at: 0 });
  await tr.recover(); assert.equal(repo.claims[0].status, 'echoue');
});

test('montant : 0,1 par défaut, configurable, plafonné à 1', () => {
  assert.equal(amountFromEnv({}), 0.1); assert.equal(amountFromEnv({ TEST_RECEIVE_AMOUNT: '0.3' }), 0.3);
  assert.equal(amountFromEnv({ TEST_RECEIVE_AMOUNT: '50' }), MAX_AMOUNT); assert.equal(amountFromEnv({ TEST_RECEIVE_AMOUNT: 'abc' }), 0.1);
});

test('aucun secret dans le journal des événements', async () => {
  const { tr, repo } = setup({ env: { ...ENV_ON, WALLET_PRIVATE_SEED: 'SSECRETSEEDVALUE', PI_API_KEY: 'APIKEYVALUE' }, sendImpl: () => { throw new Error('boom SSECRETSEEDVALUE'); } });
  await tr.run(user());
  const dump = JSON.stringify(repo.events) + JSON.stringify(repo.claims);
  assert.equal(dump.includes('SSECRETSEEDVALUE'), false); assert.equal(dump.includes('APIKEYVALUE'), false);
});

test('contrôle Pi : autorisation « payments » absente ou identifiant différent → refus sans réserver de place', async () => {
  const mk = (me) => { const t = setup(); t.tr = createTestReceive({ repo: t.repo, pi: { me: async () => me, createPayment: async () => { throw new Error('ne doit pas être appelé'); } }, chain: { address: () => 'GAPP' }, env: ENV_ON, log: () => {} }); return t; };
  let t = mk({ uid: 'pi1', credentials: { scopes: ['username', 'payments'] } });
  assert.equal((await t.tr.run(user(), 'tok')).error, 'missing_scope'); assert.equal(t.repo.claims.length, 0);
  t = mk({ uid: 'autre', credentials: { scopes: ['username', 'payments'] } });
  assert.equal((await t.tr.run(user(), 'tok')).error, 'uid_mismatch'); assert.equal(t.repo.claims.length, 0);
});

test('jeton avec payments seul → missing_scope sans réserver ; payments + wallet_address → l\'envoi continue', async () => {
  const mk = (scopes) => { const t = setup(); t.tr = createTestReceive({ repo: t.repo, pi: { me: async () => ({ uid: 'pi1', credentials: { scopes } }), createPayment: t.pi?.createPayment || (async () => ({ identifier: 'payZ', network: NETWORK, to_address: 'GDEST', from_address: 'GAPP' })), getPayment: async () => ({}), complete: async () => ({}), cancel: async () => ({}) }, chain: { address: () => 'GAPP', send: async () => ({ hash: 'txZ' }) }, env: ENV_ON, log: () => {} }); return t; };
  let t = mk(['username', 'payments']);
  assert.equal((await t.tr.run(user(), 'tok')).error, 'missing_scope'); assert.equal(t.repo.claims.length, 0);
  t = mk(['username', 'payments', 'wallet_address']);
  const r = await t.tr.run(user(), 'tok'); assert.equal(r.ok, true); assert.equal(r.status, 'complete'); assert.equal(t.repo.claims.length, 1);
});
