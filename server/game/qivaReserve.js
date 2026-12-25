// Réserve QIVA : solde réel du compte Distributor (blockchain), soldes dus aux joueurs, prix lu dans le pool.
// Règle de trésorerie : on ne vend et on ne distribue jamais plus que (réserve − soldes dus − commandes en attente).
import { HORIZON, tokenCode, loadTokenKeys } from './devTokenRoutes.js';

export const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d; };
export const saleCfg = () => ({
  enabled: process.env.QIVA_SALE_ENABLED !== 'false',
  margin: num(process.env.QIVA_SALE_MARGIN, 0.05),
  fixedPrice: num(process.env.QIVA_FIXED_PRICE, 0.001) || 0.001,   // Pi par QIVA : 1 000 QIVA = 1 π, si le pool est introuvable
  spendEnabled: process.env.QIVA_SPEND_ENABLED === 'true',   // ancienne conversion QIVA → pièces : plus utilisée, le QIVA se joue directement
  maxDeviation: Math.max(2, num(process.env.QIVA_MAX_DEVIATION, 20)),
  coinsPerQiva: Math.max(1, Math.floor(num(process.env.QIVA_COINS_PER_QIVA, 200))),
  refillDailyMax: Math.max(1, Math.floor(num(process.env.QIVA_REFILL_DAILY_MAX, 500))),
});
// Paquets de QIVA : 1 QIVA = 1 question du Quiz. 100 QIVA = une partie de 10 questions, de quoi essayer pour quelques centimes de π.
// Les ids q1…q5 sont ceux des commandes déjà enregistrées : on ne les change pas. Deux petits paquets d'essai (s1, s2) s'ajoutent devant.
export const CHESTS = [{ id: 's1', qiva: 100 }, { id: 's2', qiva: 250 }, ...[500, 1000, 2500, 5000, 10000].map((qiva, i) => ({ id: `q${i + 1}`, qiva }))];
export const quotePi = (qiva, price, margin) => Math.max(0.0001, Math.ceil(qiva * price * (1 + margin) * 1e4) / 1e4);

export function createReserve({ supabase, loadSdk = () => import('@stellar/stellar-sdk') }) {
  let priceCache = null;
  const configured = () => !!process.env.PI_TESTNET_DISTRIBUTOR_SECRET;
  // Mode interne (app Mainnet sans jeton) : QIVA_MODE=internal. Le joueur paie en Pi, reçoit de l'essence interne.
  const internal = () => process.env.QIVA_MODE === 'internal';

  async function price(force = false) {
    if (!force && priceCache && Date.now() - priceCache.at < 30000) return priceCache;
    const fixed = saleCfg().fixedPrice;
    let out = { piPerQiva: fixed, source: 'fixed', reserves: null, at: Date.now() };
    if (configured()) {
      try {
        const { sdk, issuer } = await loadTokenKeys(loadSdk);
        const server = new sdk.Horizon.Server(HORIZON);
        const token = new sdk.Asset(tokenCode(), issuer.publicKey());
        const r = await server.liquidityPools().forAssets(sdk.Asset.native(), token).call();
        const pool = r.records?.[0];
        const a = Number(pool?.reserves?.find((x) => x.asset === 'native')?.amount);
        const b = Number(pool?.reserves?.find((x) => x.asset !== 'native')?.amount);
        if (a > 0 && b > 0) {
          const pp = a / b; const dev = saleCfg().maxDeviation;
          // Garde-fou : un pool déséquilibré ne doit jamais fixer le prix de vente.
          if (pp > fixed * dev || pp < fixed / dev) out = { piPerQiva: fixed, source: 'fixed_abnormal', poolPrice: pp, reserves: { testPi: a, qiva: b }, at: Date.now() };
          else out = { piPerQiva: pp, source: 'pool', reserves: { testPi: a, qiva: b }, at: Date.now() };
        }
      } catch (e) { console.log('qiva: prix du pool indisponible', e?.message); }
    }
    priceCache = out; return out;
  }

  async function chain() {
    const { sdk, issuer, dist } = await loadTokenKeys(loadSdk);
    const server = new sdk.Horizon.Server(HORIZON);
    const acc = await server.loadAccount(dist.publicKey());
    const code = tokenCode();
    const q = acc.balances.find((b) => b.asset_code === code && b.asset_issuer === issuer.publicKey());
    const n = acc.balances.find((b) => b.asset_type === 'native');
    return { qiva: Number(q?.balance || 0), native: Number(n?.balance || 0), distributor: dist.publicKey(), issuer: issuer.publicKey() };
  }

  async function snapshot() {
    const c = await chain();
    const { data: liab } = await supabase.rpc('qiva_liabilities');
    const { data: pend } = await supabase.from('pi_orders').select('coins').like('pack_id', 'qiva:%').in('status', ['created', 'approved']).gte('created_at', new Date(Date.now() - 15 * 60000).toISOString());
    const pending = (pend || []).reduce((s, o) => s + Number(o.coins), 0);
    const liabilities = Number(liab || 0);
    return { ...c, liabilities, pending, available: Math.max(0, c.qiva - liabilities - pending) };
  }
  // Quantité de QIVA à vendre au pool pour ramener son prix près de la cible (produit constant, frais de 0,3 % inclus).
  function rebalancePlan(reserves, target, maxQiva) {
    const { testPi: a, qiva: b } = reserves; const k = a * b;
    const need = Math.sqrt(k / target) - b;                     // QIVA nets à ajouter
    const x = Math.min(maxQiva, Math.max(0, Math.ceil(need / 0.997)));
    const qNew = b + x * 0.997; const aNew = k / qNew;
    return { sell: x, expectedPi: Math.max(0, a - aNew), priceAfter: aNew / qNew };
  }
  return { price, chain, snapshot, configured, internal, rebalancePlan };
}
