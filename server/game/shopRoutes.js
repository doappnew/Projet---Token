// Boutique de pièces payée en Pi. RÈGLES : le serveur décide du pack, du montant et du crédit ; le navigateur n'envoie
// que des identifiants. Chaque paiement est vérifié auprès de l'API Pi avant d'être approuvé puis complété, et la commande
// n'est créditée qu'une seule fois (RPC atomique). Les pièces restent virtuelles : pas de retrait, pas de conversion.
// 10 coffres d'approvisionnement. Prix en Pi de TEST (estimation : la valeur du Pi n'est pas connue). Le serveur seul fixe prix et pièces.
export const PACKS = [
  { id: 'c1', label: 'Coffre 1000', coins: 1000, pi: 0.5 },
  { id: 'c2', label: 'Coffre 1500', coins: 1500, pi: 0.7 },
  { id: 'c3', label: 'Coffre 2000', coins: 2000, pi: 0.9 },
  { id: 'c4', label: 'Coffre 2500', coins: 2500, pi: 1.1 },
  { id: 'c5', label: 'Coffre 3000', coins: 3000, pi: 1.3 },
  { id: 'c6', label: 'Coffre 3500', coins: 3500, pi: 1.5 },
  { id: 'c7', label: 'Coffre 4000', coins: 4000, pi: 1.7 },
  { id: 'c8', label: 'Coffre 4500', coins: 4500, pi: 1.9 },
  { id: 'c9', label: 'Coffre 5000', coins: 5000, pi: 2.1 },
  { id: 'c10', label: 'Coffre 5500', coins: 5500, pi: 2.3 },
];
const PI_API = 'https://api.minepi.com/v2';

const orderRate = new Map();
function tooMany(id) {
  const now = Date.now(); const l = (orderRate.get(id) || []).filter((t) => now - t < 60_000); l.push(now); orderRate.set(id, l); return l.length > 10;
}
setInterval(() => orderRate.clear(), 10 * 60_000).unref();

export function registerShopRoutes(app, { supabase, requireAuth, piFetch = fetch, apiKey = () => process.env.PI_API_KEY }) {
  const piCall = async (path, method = 'GET', body) => {
    const r = await piFetch(`${PI_API}${path}`, {
      method, headers: { Authorization: `Key ${apiKey()}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
    });
    let data = null; try { data = await r.json(); } catch { /* corps vide */ }
    if (!r.ok) console.log(`shop: API Pi ${method} ${path.replace(/[0-9A-Za-z_-]{20,}/g, ':id')} ${r.status} ${data?.error || ''}`);
    return { ok: r.ok, status: r.status, data };
  };
  const needKey = (res) => { if (!apiKey()) { res.status(503).json({ error: 'pi_not_configured' }); return true; } return false; };

  // Retrouve la commande ET vérifie qu'elle correspond bien au paiement Pi (propriétaire, montant, identité Pi).
  async function checkedOrder(playerId, payment) {
    const orderId = payment?.metadata?.orderId;
    if (typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(orderId)) return { error: 'payment_mismatch', status: 400 };
    const { data: order } = await supabase.from('pi_orders').select('*').eq('id', orderId).maybeSingle();
    if (!order || order.player_id !== playerId) return { error: 'payment_mismatch', status: 404 };
    const { data: player } = await supabase.from('players').select('pi_uid').eq('id', playerId).single();
    if (!player?.pi_uid || payment.user_uid !== player.pi_uid) return { error: 'payment_mismatch', status: 403 };
    if (Math.abs(Number(payment.amount) - Number(order.amount_pi)) > 1e-9) return { error: 'payment_mismatch', status: 400 };
    return { order };
  }

  async function complete(res, playerId, paymentId, payment, order) {
    const tx = payment?.transaction;
    if (!payment?.status?.transaction_verified || !tx?.txid) return res.status(409).json({ error: 'payment_not_ready' });
    if (!payment.status.developer_completed) {
      const c = await piCall(`/payments/${paymentId}/complete`, 'POST', { txid: tx.txid });
      if (!c.ok && !/already/i.test(String(c.data?.error || c.data?.message || ''))) return res.status(502).json({ error: 'pi_unreachable' });
    }
    if (String(order.pack_id).startsWith('qiva:')) {   // commande de QIVA : livraison dans le solde interne, une seule fois
      const q = await supabase.rpc('qiva_credit_order', { p_order: order.id, p_payment: paymentId, p_txid: tx.txid });
      const row = Array.isArray(q.data) ? q.data[0] : q.data;
      if (q.error || !row) { console.log(`shop: livraison QIVA ${q.error?.message}`); return res.status(500).json({ error: 'database_error' }); }
      return res.json({ qiva: true, credited: row.credited, balance: Number(row.balance), packCoins: Number(row.qiva) });
    }
    const { data, error } = await supabase.rpc('shop_credit_order', { p_order: order.id, p_payment: paymentId, p_txid: tx.txid });
    const r = data?.[0];
    if (error || !r) { console.log(`shop: crédit ${error?.message}`); return res.status(500).json({ error: 'database_error' }); }
    return res.json({ coins: r.coins, credited: r.credited, packCoins: order.coins });
  }

  app.get('/api/shop/packs', requireAuth, (req, res) => {
    res.json({ configured: !!apiKey(), packs: PACKS });
  });

  app.post('/api/shop/orders', requireAuth, async (req, res) => {
    if (needKey(res)) return;
    const pack = PACKS.find((p) => p.id === req.body?.packId);
    if (!pack) return res.status(400).json({ error: 'bad_request' });
    if (tooMany(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const { data: player } = await supabase.from('players').select('pi_uid').eq('id', req.playerId).single();
    if (!player?.pi_uid) return res.status(403).json({ error: 'pi_account_required' });
    const { data: o, error } = await supabase.from('pi_orders')
      .insert({ player_id: req.playerId, pack_id: pack.id, coins: pack.coins, amount_pi: pack.pi }).select('id').single();
    if (error || !o) { console.log(`shop: commande ${error?.message}`); return res.status(500).json({ error: 'database_error' }); }
    res.status(201).json({ orderId: o.id, amountPi: pack.pi, memo: `ORQIVANA ${pack.label} : ${pack.coins} pièces` });
  });

  app.post('/api/shop/payments/approve', requireAuth, async (req, res) => {
    if (needKey(res)) return;
    const paymentId = req.body?.paymentId;
    if (typeof paymentId !== 'string' || paymentId.length < 8 || paymentId.length > 200) return res.status(400).json({ error: 'bad_request' });
    const g = await piCall(`/payments/${encodeURIComponent(paymentId)}`);
    if (!g.ok) return res.status(502).json({ error: 'pi_unreachable' });
    const chk = await checkedOrder(req.playerId, g.data);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    if (chk.order.status === 'completed') return res.status(409).json({ error: 'already_paid' });
    const a = await piCall(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
    if (!a.ok) return res.status(502).json({ error: 'pi_unreachable' });
    await supabase.from('pi_orders').update({ status: 'approved', payment_id: paymentId }).eq('id', chk.order.id).eq('status', 'created');
    res.json({ approved: true });
  });

  app.post('/api/shop/payments/complete', requireAuth, async (req, res) => {
    if (needKey(res)) return;
    const paymentId = req.body?.paymentId;
    if (typeof paymentId !== 'string' || paymentId.length < 8 || paymentId.length > 200) return res.status(400).json({ error: 'bad_request' });
    const g = await piCall(`/payments/${encodeURIComponent(paymentId)}`);
    if (!g.ok) return res.status(502).json({ error: 'pi_unreachable' });
    const chk = await checkedOrder(req.playerId, g.data);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    return complete(res, req.playerId, paymentId, g.data, chk.order);
  });

  // Paiement resté en suspens (app fermée en plein achat) : on le termine, ou on l'annule, à la prochaine connexion.
  app.post('/api/shop/payments/incomplete', requireAuth, async (req, res) => {
    if (needKey(res)) return;
    const paymentId = req.body?.paymentId;
    if (typeof paymentId !== 'string' || paymentId.length < 8 || paymentId.length > 200) return res.status(400).json({ error: 'bad_request' });
    const g = await piCall(`/payments/${encodeURIComponent(paymentId)}`);
    if (!g.ok) return res.status(502).json({ error: 'pi_unreachable' });
    const chk = await checkedOrder(req.playerId, g.data);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    if (g.data.status?.cancelled || g.data.status?.user_cancelled) {
      await supabase.from('pi_orders').update({ status: 'cancelled' }).eq('id', chk.order.id).eq('status', 'created');
      return res.json({ cancelled: true });
    }
    return complete(res, req.playerId, paymentId, g.data, chk.order);
  });
}
