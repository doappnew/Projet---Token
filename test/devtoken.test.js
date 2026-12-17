import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createFake } from './fakeSupabase.js';
import { registerDevTokenRoutes } from '../server/game/devTokenRoutes.js';

// Faux SDK Stellar : enregistre les opérations, aucune requête réseau.
function fakeSdk(state) {
  class Keypair { constructor(s) { this.s = s; } static fromSecret(s) { return new Keypair(s); } static fromRawEd25519Seed(b) { return new Keypair('SISS' + b.toString('hex').slice(0, 6)); } publicKey() { return this.s === 'SD' ? 'GD' : 'G' + this.s.slice(1); } }
  class Asset { constructor(c, i) { this.code = c; this.issuer = i; } }
  const Operation = { createAccount: (o) => ({ t: 'acct', ...o }), changeTrust: (o) => ({ t: 'trust', ...o }), payment: (o) => ({ t: 'pay', ...o }), setOptions: (o) => ({ t: 'opt', ...o }) };
  class TransactionBuilder { constructor(acc) { this.acc = acc; } addOperation(op) { this.op = op; return this; } setTimeout() { return this; } build() { const self = this; return { sign() {}, op: self.op, acc: self.acc }; } }
  const Horizon = { Server: class {
    async loadAccount(pk) { const a = state.accounts[pk] || (pk === state.issuerPk ? state.accounts.ISS : undefined); if (!a) { const e = new Error('nf'); e.response = { status: 404 }; throw e; } return { ...a, balances: a.balances || [] }; }
    async fetchBaseFee() { return 100000; }
    async submitTransaction(tx) { state.ops.push(tx.op.t); if (tx.op.t === 'acct') { state.issuerPk = tx.op.destination; state.accounts[tx.op.destination] = {}; return { hash: 'h' + state.ops.length }; } if (tx.op.t === 'trust') state.accounts[tx.acc.pk || 'GD'].balances = [{ asset_code: tx.op.asset.code, asset_issuer: tx.op.asset.issuer, balance: '0' }]; if (tx.op.t === 'pay') state.accounts.GD.balances[0].balance = tx.op.amount; if (tx.op.t === 'opt') (state.accounts.GI || state.accounts[state.issuerPk]).home_domain = tx.op.homeDomain; return { hash: 'h' + state.ops.length }; }
  } };
  return { Keypair, Asset, Operation, TransactionBuilder, Horizon };
}

async function setup(env = {}) {
  Object.assign(process.env, { DEV_USERNAMES: 'boss', PI_TESTNET_ISSUER_SECRET: 'SI', PI_TESTNET_DISTRIBUTOR_SECRET: 'SD' }, env);
  const boss = { id: 'p1', username: 'boss', pi_username: 'boss' }, other = { id: 'p2', username: 'x', pi_username: 'x' };
  const fake = createFake({ players: [boss, other] });
  const state = { accounts: { GI: {}, GD: {} }, ops: [] };
  const app = express(); app.use(express.json());
  const requireAuth = (req, res, next) => { req.playerId = req.get('x-player'); req.playerId ? next() : res.status(401).json({ error: 'unauthorized' }); };
  registerDevTokenRoutes(app, { supabase: fake, requireAuth, loadSdk: async () => fakeSdk(state) });
  return new Promise((resolve) => { const server = app.listen(0, () => { const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (p, method, path) => { const r = await fetch(base + path, { method, headers: { 'x-player': p } }); const t = await r.text(); let b; try { b = JSON.parse(t); } catch { b = t; } return { status: r.status, body: b }; };
    resolve({ call, state, close: () => server.close() }); }); });
}

test('seul le développeur accède aux routes token', async () => {
  const s = await setup();
  assert.equal((await s.call('p2', 'GET', '/api/dev/token/status')).status, 403);
  assert.equal((await s.call('p2', 'POST', '/api/dev/token/create')).status, 403);
  const st = await s.call('p1', 'GET', '/api/dev/token/status');
  assert.equal(st.status, 200); assert.equal(st.body.issuer, 'GI'); assert.ok(!JSON.stringify(st.body).includes('SI'));
  s.close();
});

test('création : trustline, émission, domaine, puis relance sans doublon', async () => {
  const s = await setup();
  const r = await s.call('p1', 'POST', '/api/dev/token/create');
  assert.equal(r.body.ok, true); assert.deepEqual(s.state.ops, ['trust', 'pay', 'opt']);
  const r2 = await s.call('p1', 'POST', '/api/dev/token/create');
  assert.equal(r2.body.ok, true); assert.equal(s.state.ops.length, 3);
  const toml = await s.call('p2', 'GET', '/.well-known/pi.toml');
  assert.match(toml.body, /issuer = "GI"/); assert.ok(!toml.body.includes('SI"'));
  s.close();
});

test('portefeuille non activé : erreur claire, pas de plantage', async () => {
  const s = await setup(); delete s.state.accounts.GD;
  const r = await s.call('p1', 'POST', '/api/dev/token/create');
  assert.equal(r.status, 502); assert.equal(r.body.error, 'not_activated');
  s.close();
});

test('une seule clé : l\'Issuer est dérivé et créé par le Distributor', async () => {
  const s = await setup(); delete process.env.PI_TESTNET_ISSUER_SECRET; delete s.state.accounts.GI;
  const st = await s.call('p1', 'GET', '/api/dev/token/status');
  assert.equal(st.body.configured, true); assert.match(st.body.issuer, /^GISS/); assert.ok(!JSON.stringify(st.body).includes('"SD"'));
  const r = await s.call('p1', 'POST', '/api/dev/token/create');
  assert.equal(r.body.ok, true); assert.deepEqual(s.state.ops, ['acct', 'trust', 'pay', 'opt']);
  const r2 = await s.call('p1', 'POST', '/api/dev/token/create');
  assert.equal(r2.body.ok, true); assert.equal(s.state.ops.length, 4);
  s.close();
});
