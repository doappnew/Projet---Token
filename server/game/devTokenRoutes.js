// Création d'un token d'ESSAI sur Pi TESTNET (aucune valeur), réservée aux développeurs (DEV_USERNAMES).
// Clé secrète testnet : uniquement dans Render, variable PI_TESTNET_DISTRIBUTOR_SECRET (jamais renvoyée ni journalisée).
// Le compte « Issuer » est dérivé de façon déterministe de cette clé (aucune seconde clé à gérer) et créé par le Distributor.
// Option : PI_TESTNET_ISSUER_SECRET pour imposer un Issuer existant.
import crypto from 'node:crypto';
const HORIZON = 'https://api.testnet.minepi.com';
const PASSPHRASE = 'Pi Testnet';
const devNames = () => (process.env.DEV_USERNAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
const tokenCode = () => (/^[A-Za-z0-9]{1,12}$/.test(process.env.TESTNET_TOKEN_CODE || '') ? process.env.TESTNET_TOKEN_CODE : 'QIVA');
const tokenAmount = () => String(process.env.TESTNET_TOKEN_AMOUNT || '100000').replace(/[^0-9.]/g, '') || '100000';
const homeDomain = () => (process.env.TESTNET_HOME_DOMAIN || 'quiz-pi.onrender.com').replace(/^https?:\/\//, '').replace(/\/.*$/, '');

export function registerDevTokenRoutes(app, { supabase, requireAuth, loadSdk = () => import('@stellar/stellar-sdk') }) {
  const isDev = async (playerId) => {
    const names = devNames(); if (!names.length) return false;
    const { data } = await supabase.from('players').select('pi_username').eq('id', playerId).single();
    return !!data?.pi_username && names.includes(String(data.pi_username).toLowerCase());
  };
  const haveKeys = () => !!process.env.PI_TESTNET_DISTRIBUTOR_SECRET;
  const keys = async () => {
    const sdk = await loadSdk();
    const dist = sdk.Keypair.fromSecret(process.env.PI_TESTNET_DISTRIBUTOR_SECRET);
    const issuer = process.env.PI_TESTNET_ISSUER_SECRET ? sdk.Keypair.fromSecret(process.env.PI_TESTNET_ISSUER_SECRET)
      : sdk.Keypair.fromRawEd25519Seed(crypto.createHash('sha256').update('orqivana-testnet-issuer:' + process.env.PI_TESTNET_DISTRIBUTOR_SECRET).digest());
    return { sdk, issuer, dist };
  };

  // pi.toml : le Pi Wallet le lit pour afficher le token (nom, image, émetteur).
  app.get('/.well-known/pi.toml', async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    if (!haveKeys()) return res.status(404).type('text/plain').send('Token non configuré');
    try {
      const { issuer } = await keys();
      const base = process.env.APP_URL || 'https://quiz-pi.onrender.com';
      res.type('text/plain').send(
`[[CURRENCIES]]
code = "${tokenCode()}"
issuer = "${issuer.publicKey()}"
name = "ORQIVANA"
desc = "Token d'essai ORQIVANA sur Pi Testnet. Sans valeur, jamais sur le Mainnet."
image = "${base}/assets/${tokenCode().toLowerCase()}.png"
`);
    } catch { res.status(500).type('text/plain').send('Configuration invalide'); }
  });

  app.get('/api/dev/token/status', requireAuth, async (req, res) => {
    if (!(await isDev(req.playerId))) return res.status(403).json({ error: 'forbidden' });
    const out = { code: tokenCode(), amount: tokenAmount(), domain: homeDomain(), configured: haveKeys() };
    if (!out.configured) return res.json({ ...out, missing: ['PI_TESTNET_DISTRIBUTOR_SECRET'] });
    try { const { issuer, dist } = await keys(); out.issuer = issuer.publicKey(); out.distributor = dist.publicKey(); }
    catch { return res.status(500).json({ ...out, error: 'invalid_keys' }); }
    res.json(out);
  });

  app.post('/api/dev/token/create', requireAuth, async (req, res) => {
    if (!(await isDev(req.playerId))) return res.status(403).json({ error: 'forbidden' });
    if (!haveKeys()) return res.status(400).json({ error: 'not_configured' });
    const steps = [];
    try {
      const { sdk, issuer, dist } = await keys();
      const { Horizon, Asset, Operation, TransactionBuilder } = sdk;
      const server = new Horizon.Server(HORIZON);
      const asset = new Asset(tokenCode(), issuer.publicKey());
      const send = async (kp, op) => {
        const acc = await server.loadAccount(kp.publicKey());
        const fee = String(await server.fetchBaseFee());
        const tx = new TransactionBuilder(acc, { fee, networkPassphrase: PASSPHRASE }).addOperation(op).setTimeout(60).build();
        tx.sign(kp);
        return (await server.submitTransaction(tx)).hash;
      };
      const load = async (kp, label) => {
        try { return await server.loadAccount(kp.publicKey()); }
        catch (e) { if (e?.response?.status === 404) { const err = new Error(`${label} non activé sur le testnet`); err.code = 'not_activated'; throw err; } throw e; }
      };
      const distAcc = await load(dist, 'Distributor');
      let issExists = true;
      try { await server.loadAccount(issuer.publicKey()); } catch (e) { if (e?.response?.status === 404) issExists = false; else throw e; }
      if (!issExists) steps.push({ step: 'issuer', hash: await send(dist, Operation.createAccount({ destination: issuer.publicKey(), startingBalance: process.env.TESTNET_ISSUER_FUNDING || '3' })) }); else steps.push({ step: 'issuer', skipped: true });
      const bal = distAcc.balances.find((b) => b.asset_code === asset.code && b.asset_issuer === issuer.publicKey());
      if (!bal) { steps.push({ step: 'trustline', hash: await send(dist, Operation.changeTrust({ asset })) }); } else steps.push({ step: 'trustline', skipped: true });
      if (!bal || Number(bal.balance) <= 0) { steps.push({ step: 'mint', hash: await send(issuer, Operation.payment({ destination: dist.publicKey(), asset, amount: tokenAmount() })) }); } else steps.push({ step: 'mint', skipped: true, balance: bal.balance });
      const issAcc = await load(issuer, 'Issuer');
      if (issAcc.home_domain !== homeDomain()) { steps.push({ step: 'domain', hash: await send(issuer, Operation.setOptions({ homeDomain: homeDomain() })) }); } else steps.push({ step: 'domain', skipped: true });
      console.log(`devtoken: ok ${tokenCode()} (${steps.map((s) => s.step + (s.skipped ? '=déjà' : '=ok')).join(', ')})`);
      res.json({ ok: true, code: tokenCode(), issuer: issuer.publicKey(), distributor: dist.publicKey(), steps });
    } catch (e) {
      const detail = e?.response?.data?.extras?.result_codes || e?.message || 'erreur';
      console.log('devtoken: échec', JSON.stringify(detail).slice(0, 300));
      res.status(502).json({ ok: false, error: e?.code || 'testnet_error', detail, steps });
    }
  });

  // Pool de liquidité QIVA / Test-Pi créé depuis le Distributor (repli si l'écran du Pi Wallet ne permet pas la saisie).
  // Réservé au développeur ; testnet seulement. Le prix de départ = montant Test-Pi / montant QIVA.
  app.post('/api/dev/token/pool', requireAuth, async (req, res) => {
    if (!(await isDev(req.playerId))) return res.status(403).json({ error: 'forbidden' });
    if (!haveKeys()) return res.status(400).json({ error: 'not_configured' });
    const qiva = Number(req.body?.qiva), testpi = Number(req.body?.testpi);
    if (!(qiva > 0 && qiva <= 100000) || !(testpi > 0 && testpi <= 1000)) return res.status(400).json({ error: 'bad_amounts' });
    try {
      const { sdk, issuer, dist } = await keys();
      const { Horizon, Asset, Operation, TransactionBuilder, LiquidityPoolAsset, LiquidityPoolFeeV18, getLiquidityPoolId } = sdk;
      const server = new Horizon.Server(HORIZON);
      const native = Asset.native(); const token = new Asset(tokenCode(), issuer.publicKey());
      const poolId = Buffer.from(getLiquidityPoolId('constant_product', { assetA: native, assetB: token, fee: LiquidityPoolFeeV18 })).toString('hex');
      const acc = await server.loadAccount(dist.publicKey());
      if (acc.balances.some((b) => b.liquidity_pool_id === poolId)) return res.json({ ok: true, already: true, poolId });
      const price = testpi / qiva;
      const fee = String(await server.fetchBaseFee());
      const tx = new TransactionBuilder(acc, { fee, networkPassphrase: PASSPHRASE })
        .addOperation(Operation.changeTrust({ asset: new LiquidityPoolAsset(native, token, LiquidityPoolFeeV18) }))
        .addOperation(Operation.liquidityPoolDeposit({ liquidityPoolId: poolId, maxAmountA: testpi.toFixed(7), maxAmountB: qiva.toFixed(7), minPrice: (price * 0.95).toFixed(7), maxPrice: (price * 1.05).toFixed(7) }))
        .setTimeout(60).build();
      tx.sign(dist);
      const r = await server.submitTransaction(tx);
      console.log(`devtoken: pool ${tokenCode()}/Test-Pi créé`);
      res.json({ ok: true, poolId, hash: r.hash, price });
    } catch (e) {
      const detail = e?.response?.data?.extras?.result_codes || e?.message || 'erreur';
      console.log('devtoken: pool échec', JSON.stringify(detail).slice(0, 300));
      res.status(502).json({ ok: false, error: 'testnet_error', detail });
    }
  });
}

// Utilitaires partagés avec les retraits QIVA (même Distributor et même Issuer dérivé).
export { HORIZON, PASSPHRASE, tokenCode };
export async function loadTokenKeys(loadSdk = () => import('@stellar/stellar-sdk')) {
  const sdk = await loadSdk();
  const dist = sdk.Keypair.fromSecret(process.env.PI_TESTNET_DISTRIBUTOR_SECRET);
  const issuer = process.env.PI_TESTNET_ISSUER_SECRET ? sdk.Keypair.fromSecret(process.env.PI_TESTNET_ISSUER_SECRET)
    : sdk.Keypair.fromRawEd25519Seed(crypto.createHash('sha256').update('orqivana-testnet-issuer:' + process.env.PI_TESTNET_DISTRIBUTOR_SECRET).digest());
  return { sdk, issuer, dist };
}
