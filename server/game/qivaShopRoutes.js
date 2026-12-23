// Boutique de QIVA payée en Pi (testnet) : prix lu dans le pool, commande verrouillée, livraison dans le solde interne du joueur.
// Le paiement lui-même (approbation, vérification auprès de Pi, finalisation) passe par shopRoutes ; ici : devis, commande, réserves, paliers.
import { randomUUID } from 'node:crypto';
import { HORIZON, PASSPHRASE, tokenCode, loadTokenKeys } from './devTokenRoutes.js';
import { makeAdminGuard } from './adminRoutes.js';
import { CHESTS, saleCfg, quotePi } from './qivaReserve.js';
import { PACKS } from './shopRoutes.js';
import { TIERS, tierFor } from '../../shared/tiers.js';

export function registerQivaShopRoutes(app, { supabase, requireAuth, reserve, loadSdk = () => import('@stellar/stellar-sdk') }) {
  const guard = makeAdminGuard(supabase);
  const hits = new Map();
  const tooMany = (id) => { const now = Date.now(); const a = (hits.get(id) || []).filter((t) => now - t < 60000); a.push(now); hits.set(id, a); return a.length > 12; };

  app.get('/api/qiva/shop', requireAuth, async (req, res) => {
    try {
      const c = saleCfg(); const p = await reserve.price();
      let available = null;
      if (!reserve.internal?.() && reserve.configured()) { try { available = (await reserve.snapshot()).available; } catch { /* réserve illisible */ } }
      res.json({
        enabled: c.enabled && (reserve.internal?.() || reserve.configured()) && !!process.env.PI_API_KEY, code: tokenCode(), network: reserve.internal?.() ? 'internal' : 'testnet',
        price: { piPerQiva: p.piPerQiva, source: p.source }, margin: c.margin, available,
        chests: CHESTS.map((x) => ({ id: x.id, qiva: x.qiva, pi: quotePi(x.qiva, p.piPerQiva, c.margin), soldOut: available !== null && available < x.qiva })),
        spendEnabled: c.spendEnabled, coinsPerQiva: c.coinsPerQiva,
      });
    } catch (e) { console.log('qiva: shop', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.post('/api/qiva/shop/orders', requireAuth, async (req, res) => {
    try {
      const c = saleCfg();
      const internal = !!reserve.internal?.();
      if (!c.enabled || !(internal || reserve.configured())) return res.status(503).json({ error: 'sale_disabled' });
      if (!process.env.PI_API_KEY) return res.status(503).json({ error: 'pi_not_configured' });
      const chest = CHESTS.find((x) => x.id === req.body?.chestId);
      if (!chest) return res.status(400).json({ error: 'bad_request' });
      if (tooMany(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
      const { data: player } = await supabase.from('players').select('pi_uid').eq('id', req.playerId).single();
      if (!player?.pi_uid) return res.status(403).json({ error: 'pi_account_required' });
      const snap = internal ? { available: Infinity } : await reserve.snapshot();   // la réserve doit couvrir la vente (sauf mode interne)
      if (snap.available < chest.qiva) return res.status(409).json({ error: 'sold_out' });
      const p = await reserve.price(); const pi = quotePi(chest.qiva, p.piPerQiva, c.margin);
      const { data: o, error } = await supabase.from('pi_orders').insert({ player_id: req.playerId, pack_id: `qiva:${chest.id}`, coins: chest.qiva, amount_pi: pi }).select('id').single();
      if (error || !o) { console.log('qiva: commande', error?.message); return res.status(500).json({ error: 'database_error' }); }
      res.status(201).json({ orderId: o.id, amountPi: pi, qiva: chest.qiva, memo: `ORQIVANA : ${chest.qiva} ${tokenCode()}` });
    } catch (e) { console.log('qiva: commande', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  // QIVA gagné -> pièces de jeu (interrupteur QIVA_SPEND_ENABLED, coupé par défaut : conformité Mainnet à confirmer)
  app.post('/api/qiva/spend-coins', requireAuth, async (req, res) => {
    const c = saleCfg();
    if (!c.spendEnabled) return res.status(403).json({ error: 'spend_disabled' });
    const qiva = Math.floor(Number(req.body?.qiva));
    if (!Number.isFinite(qiva) || qiva <= 0 || qiva > 10000) return res.status(400).json({ error: 'bad_amount' });
    const { data, error } = await supabase.rpc('qiva_buy_coins', { p_player: req.playerId, p_qiva: qiva, p_coins: qiva * c.coinsPerQiva, p_ref: `s:${randomUUID()}` });
    if (error) { console.log('qiva: spend', error.message); return res.status(500).json({ error: 'database_error' }); }
    const r = Array.isArray(data) ? data[0] : data;
    if (!r?.ok) return res.status(400).json({ error: r?.reason || 'refused', balance: Number(r?.balance ?? 0) });
    res.json({ ok: true, balance: Number(r.balance), coins: r.coins, added: qiva * c.coinsPerQiva });
  });

  // Coffres de pièces payés en QIVA : le QIVA est l'essence du jeu. Prix = pièces / pièces par QIVA (arrondi au-dessus), fixé par le serveur.
  app.get('/api/qiva/chests', requireAuth, async (req, res) => {
    const c = saleCfg();
    const { data } = await supabase.rpc('qiva_balance_of', { p_player: req.playerId });
    res.json({ enabled: c.spendEnabled, coinsPerQiva: c.coinsPerQiva, balance: Number(data ?? 0), chests: PACKS.map((k) => ({ id: k.id, coins: k.coins, qiva: Math.ceil(k.coins / c.coinsPerQiva) })) });
  });
  app.post('/api/qiva/buy-chest', requireAuth, async (req, res) => {
    const c = saleCfg();
    if (!c.spendEnabled) return res.status(403).json({ error: 'spend_disabled' });
    const pack = PACKS.find((k) => k.id === req.body?.packId);
    if (!pack) return res.status(400).json({ error: 'bad_request' });
    if (tooMany(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const qiva = Math.ceil(pack.coins / c.coinsPerQiva);
    const { data, error } = await supabase.rpc('qiva_buy_coins', { p_player: req.playerId, p_qiva: qiva, p_coins: pack.coins, p_ref: `s:${randomUUID()}` });
    if (error) { console.log('qiva: buy-chest', error.message); return res.status(500).json({ error: 'database_error' }); }
    const r = Array.isArray(data) ? data[0] : data;
    if (!r?.ok) return res.status(400).json({ error: r?.reason || 'refused', balance: Number(r?.balance ?? 0), qiva });
    res.json({ ok: true, balance: Number(r.balance), coins: r.coins, added: pack.coins, qiva });
  });

  // Paliers de détention : solde QIVA du Pi Wallet lié (lu sur le testnet)
  app.get('/api/qiva/tier', requireAuth, async (req, res) => {
    try {
      const { data: w } = await supabase.from('qiva_wallets').select('address').eq('player_id', req.playerId).maybeSingle();
      if (!w?.address) return res.json({ linked: false, holding: 0, tier: null, tiers: TIERS });
      if (!reserve.configured()) return res.json({ linked: true, holding: 0, tier: null, tiers: TIERS });
      const { sdk, issuer } = await loadTokenKeys(loadSdk);
      let holding = 0;
      try {
        const acc = await new sdk.Horizon.Server(HORIZON).loadAccount(w.address);
        holding = Number(acc.balances.find((b) => b.asset_code === tokenCode() && b.asset_issuer === issuer.publicKey())?.balance || 0);
      } catch (e) { if (e?.response?.status !== 404) return res.status(502).json({ error: 'testnet_error' }); }
      res.json({ linked: true, holding, tier: tierFor(holding), tiers: TIERS });
    } catch (e) { console.log('qiva: tier', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  // --- Administrateur : réserves et rachat dans le pool ---
  const today = () => new Date().toISOString().slice(0, 10);
  app.get('/api/admin/reserves', requireAuth, guard, async (req, res) => {
    try {
      if (!reserve.configured()) return res.json({ configured: false });
      const snap = await reserve.snapshot(); const p = await reserve.price(); const c = saleCfg();
      const { data: sold } = await supabase.from('pi_orders').select('coins, amount_pi').like('pack_id', 'qiva:%').eq('status', 'completed').gte('completed_at', `${today()}T00:00:00Z`);
      const { data: refills } = await supabase.from('qiva_refills').select('qiva').eq('day', today());
      const refilled = (refills || []).reduce((s, r) => s + Number(r.qiva), 0);
      res.json({ configured: true, ...snap, price: p, soldToday: { qiva: (sold || []).reduce((s, o) => s + o.coins, 0), pi: Math.round((sold || []).reduce((s, o) => s + Number(o.amount_pi), 0) * 1e4) / 1e4, orders: (sold || []).length }, refilledToday: refilled, refillDailyMax: c.refillDailyMax, saleEnabled: c.enabled, spendEnabled: c.spendEnabled });
    } catch (e) { console.log('admin: reserves', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  // Rééquilibrage du pool (testnet) : le Distributor vend du QIVA au pool pour en ramener le prix près du prix de référence.
  app.post('/api/admin/reserves/rebalance', requireAuth, guard, async (req, res) => {
    if (!reserve.configured()) return res.status(400).json({ error: 'not_configured' });
    try {
      const c = saleCfg(); const p = await reserve.price(true);
      if (!p.reserves) return res.status(409).json({ error: 'pool_unavailable' });
      const maxQiva = Math.max(1, Number(process.env.QIVA_REBALANCE_MAX) || 2000);
      const plan = reserve.rebalancePlan(p.reserves, c.fixedPrice, maxQiva);
      const out = { reserves: p.reserves, target: c.fixedPrice, ...plan };
      if (!req.body?.confirm) return res.json({ ok: true, preview: true, ...out });
      if (plan.sell < 1) return res.json({ ok: true, nothing: true, ...out });
      const { sdk, issuer, dist } = await loadTokenKeys(loadSdk);
      const { Horizon, Asset, Operation, TransactionBuilder } = sdk;
      const server = new Horizon.Server(HORIZON);
      const acc = await server.loadAccount(dist.publicKey());
      const tx = new TransactionBuilder(acc, { fee: String(await server.fetchBaseFee()), networkPassphrase: PASSPHRASE })
        .addOperation(Operation.pathPaymentStrictSend({ sendAsset: new Asset(tokenCode(), issuer.publicKey()), sendAmount: plan.sell.toFixed(7), destination: dist.publicKey(), destAsset: Asset.native(), destMin: (plan.expectedPi * 0.9).toFixed(7), path: [] }))
        .setTimeout(60).build();
      tx.sign(dist);
      const r = await server.submitTransaction(tx);
      console.log(`qiva: rééquilibrage, ${plan.sell} ${tokenCode()} vendus au pool`);
      res.json({ ok: true, done: true, txHash: r.hash, ...out });
    } catch (e) {
      const detail = JSON.stringify(e?.response?.data?.extras?.result_codes || e?.message || 'erreur').slice(0, 250);
      console.log('qiva: rééquilibrage échoué', detail);
      res.status(502).json({ ok: false, error: /insufficient_balance/.test(detail) ? 'low_balance' : 'testnet_error', detail });
    }
  });

  // Ajout de liquidité au pool (testnet) : le Distributor dépose Test-Pi + QIVA au prix actuel du pool (aucun effet sur le prix).
  app.post('/api/admin/reserves/deposit', requireAuth, guard, async (req, res) => {
    if (!reserve.configured()) return res.status(400).json({ error: 'not_configured' });
    try {
      const testpi = Number(req.body?.testpi);
      if (!(testpi >= 1 && testpi <= 5000)) return res.status(400).json({ error: 'bad_amount' });
      const p = await reserve.price(true);
      if (!p.reserves || !(p.reserves.qiva > 0 && p.reserves.testPi > 0)) return res.status(409).json({ error: 'pool_unavailable' });
      const ratio = p.reserves.qiva / p.reserves.testPi;               // QIVA par Test-Pi dans le pool
      const qiva = Math.ceil(testpi * ratio * 1e4) / 1e4;
      const out = { testpi, qiva, poolPrice: p.reserves.testPi / p.reserves.qiva, sharePct: 100 * testpi / (p.reserves.testPi + testpi) };
      if (!req.body?.confirm) return res.json({ ok: true, preview: true, ...out });
      const { sdk, issuer, dist } = await loadTokenKeys(loadSdk);
      const { Horizon, Asset, Operation, TransactionBuilder, LiquidityPoolFeeV18, getLiquidityPoolId } = sdk;
      const server = new Horizon.Server(HORIZON);
      const native = Asset.native(); const token = new Asset(tokenCode(), issuer.publicKey());
      const poolId = Buffer.from(getLiquidityPoolId('constant_product', { assetA: native, assetB: token, fee: LiquidityPoolFeeV18 })).toString('hex');
      const acc = await server.loadAccount(dist.publicKey());
      const price = testpi / qiva;
      const tx = new TransactionBuilder(acc, { fee: String(await server.fetchBaseFee()), networkPassphrase: PASSPHRASE })
        .addOperation(Operation.liquidityPoolDeposit({ liquidityPoolId: poolId, maxAmountA: testpi.toFixed(7), maxAmountB: (qiva * 1.03).toFixed(7), minPrice: (price * 0.9).toFixed(7), maxPrice: (price * 1.1).toFixed(7) }))
        .setTimeout(60).build();
      tx.sign(dist);
      const r = await server.submitTransaction(tx);
      console.log(`qiva: liquidité ajoutée, ${testpi} Test-Pi + ${qiva} ${tokenCode()}`);
      res.json({ ok: true, done: true, txHash: r.hash, ...out });
    } catch (e) {
      const detail = JSON.stringify(e?.response?.data?.extras?.result_codes || e?.message || 'erreur').slice(0, 250);
      console.log('qiva: dépôt liquidité échoué', detail);
      res.status(502).json({ ok: false, error: /insufficient_balance|underfunded/.test(detail) ? 'low_balance' : 'testnet_error', detail });
    }
  });

  app.post('/api/admin/reserves/refill', requireAuth, guard, async (req, res) => {
    const qiva = Math.floor(Number(req.body?.qiva));
    const c = saleCfg();
    if (!Number.isFinite(qiva) || qiva <= 0) return res.status(400).json({ error: 'bad_amount' });
    if (!reserve.configured()) return res.status(400).json({ error: 'not_configured' });
    try {
      const { data: refills } = await supabase.from('qiva_refills').select('qiva').eq('day', today());
      const done = (refills || []).reduce((s, r) => s + Number(r.qiva), 0);
      if (done + qiva > c.refillDailyMax) return res.status(400).json({ error: 'daily_cap', remaining: Math.max(0, c.refillDailyMax - done) });
      const { sdk, issuer, dist } = await loadTokenKeys(loadSdk);
      const { Horizon, Asset, Operation, TransactionBuilder } = sdk;
      const server = new Horizon.Server(HORIZON);
      const p = await reserve.price();
      if (p.source !== 'pool') return res.status(409).json({ error: 'pool_unavailable' });   // pool absent ou aberrant : aucun rachat
      const sendMax = (qiva * p.piPerQiva * 1.1).toFixed(7);
      const acc = await server.loadAccount(dist.publicKey());
      const fee = String(await server.fetchBaseFee());
      const tx = new TransactionBuilder(acc, { fee, networkPassphrase: PASSPHRASE })
        .addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax, destination: dist.publicKey(), destAsset: new Asset(tokenCode(), issuer.publicKey()), destAmount: qiva.toFixed(7), path: [] }))
        .setTimeout(60).build();
      tx.sign(dist);
      const r = await server.submitTransaction(tx);
      await supabase.from('qiva_refills').insert({ qiva, spent: Number(sendMax), tx_hash: r.hash });
      console.log(`qiva: rachat de ${qiva} ${tokenCode()} dans le pool`);
      res.json({ ok: true, qiva, txHash: r.hash });
    } catch (e) {
      const detail = JSON.stringify(e?.response?.data?.extras?.result_codes || e?.message || 'erreur').slice(0, 250);
      console.log('qiva: rachat échoué', detail);
      res.status(502).json({ ok: false, error: /insufficient_balance/.test(detail) ? 'low_balance' : 'testnet_error', detail });
    }
  });
}
