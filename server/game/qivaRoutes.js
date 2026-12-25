// Défi du jour Moto Rush (validé par le serveur), registre QIVA et retrait vers le Pi Wallet. TESTNET uniquement (Horizon testnet fixe).
// Aucune clé n'est jamais renvoyée ni journalisée. Le QIVA gagné vit dans un registre séparé des pièces de jeu.
import { randomUUID, randomInt } from 'node:crypto';
import { replay, MAX_TICKS, LEVELS } from '../../shared/motoSim.js';
import { utcDay, motoDaily, secondsToReset } from '../../shared/challenges.js';
import { HORIZON, PASSPHRASE, tokenCode, loadTokenKeys } from './devTokenRoutes.js';

const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };
export const cfg = () => ({
  pool: num(process.env.QIVA_DAILY_POOL, 5000),            // lot total du jour
  maxWinners: num(process.env.QIVA_MAX_WINNERS, 100),      // gagnants du défi « seuil »
  // prix d'une session de course selon la course (niveau 1 à 5) ; MOTO_SESSION_QIVA=0 la rend gratuite
  sessionPrices: process.env.MOTO_SESSION_QIVA === '0' ? [0, 0, 0, 0, 0] : [10, 10, 15, 20, 20],
  packFails: num(process.env.MOTO_SESSION_FAILS, 3),           // échecs permis dans un pack : au 3e, le pack est brûlé
  attempts: num(process.env.QIVA_RANKED_ATTEMPTS, 10),     // essais classés par jour, identiques pour tous
  minWithdraw: num(process.env.QIVA_MIN_WITHDRAW, 10),
  dailyWithdraw: num(process.env.QIVA_DAILY_WITHDRAW, 2000),
});
export const RANK_WEIGHTS = [30, 20, 15, 10, 8, 5, 4, 3, 3, 2];  // % du lot « classement » pour les rangs 1 à 10
// Partage du lot : 60 % au défi seuil (parts égales, plafond par gagnant), 40 % au classement.
export function splitPool(pool, maxWinners) {
  const threshold = Math.floor(pool * 0.6);
  return { threshold, ranking: pool - threshold, perWinnerCap: Math.max(1, Math.floor(threshold / Math.max(1, Math.floor(maxWinners / 2)))) };
}
export const validAddress = (a) => typeof a === 'string' && /^G[A-Z2-7]{55}$/.test(a);

// Contrôle de forme des commandes envoyées par le joueur (le résultat, lui, vient du rejeu serveur).
export function cleanInputs(raw) {
  if (!Array.isArray(raw) || raw.length > 30000) return null;
  const out = []; let last = -1;
  for (const e of raw) {
    if (!e || !Number.isInteger(e.t) || e.t < 0 || e.t > MAX_TICKS || e.t < last) return null;
    last = e.t;
    const o = { t: e.t };
    if (e.s !== undefined) { if (typeof e.s !== 'number' || !Number.isFinite(e.s)) return null; o.s = Math.max(-20, Math.min(20, e.s)); }
    for (const k of ['g', 'b', 'k']) if (e[k] !== undefined) o[k] = !!e[k];
    out.push(o);
  }
  return out;
}

export function registerQivaRoutes(app, { supabase, requireAuth, reserve, loadSdk = () => import('@stellar/stellar-sdk') }) {
  // --- Règlement des jours passés (paresseux, idempotent : un jour n'est réglé qu'une fois) ---
  let settledUpTo = '';
  // Bonus du classement du Quiz (30/20/10 QIVA, jamais en Pi) : réglé pour les 3 jours passés, une seule fois par jour (idempotent côté SQL).
  let quizSettledOn = '';
  async function settleQuiz() {
    const today = utcDay();
    if (quizSettledOn === today) return;
    for (let i = 1; i <= 3; i += 1) {
      const day = utcDay(new Date(Date.now() - i * 86400000));
      const r = await supabase.rpc('quiz_settle_day', { p_day: day });
      if (r.error) { if (!/quiz_settle_day/.test(r.error.message || '')) console.log('qiva: bonus Quiz', day, r.error.message); return; }
      if (r.data >= 0) console.log(`qiva: bonus Quiz du jour ${day} versé à ${r.data} joueur(s)`);
    }
    quizSettledOn = today;
  }
  async function settlePast() {
    const today = utcDay();
    if (settledUpTo === today) return;
    await settleQuiz().catch(() => {});
    const c = cfg(); const sp = splitPool(c.pool, c.maxWinners);
    // Règle de trésorerie : un lot n'est distribué que s'il est couvert par la réserve (réserve − soldes dus ≥ lot).
    if (reserve?.configured?.()) {
      try { const snap = await reserve.snapshot(); if (snap.qiva - snap.liabilities < c.pool) { console.log(`qiva: lot de ${c.pool} non couvert par la réserve (${snap.qiva - snap.liabilities}) : règlement reporté`); return; } }
      catch (e) { console.log('qiva: réserve illisible, règlement reporté', e?.message); return; }
    }
    for (let i = 1; i <= 3; i += 1) {
      const day = utcDay(new Date(Date.now() - i * 86400000));
      const a = await supabase.rpc('qiva_settle_day', { p_day: day, p_challenge: 'moto-seuil', p_pool: sp.threshold, p_max: c.maxWinners, p_per_cap: sp.perWinnerCap, p_weights: null });
      const b = await supabase.rpc('qiva_settle_day', { p_day: day, p_challenge: 'moto-classement', p_pool: sp.ranking, p_max: RANK_WEIGHTS.length, p_per_cap: sp.ranking, p_weights: RANK_WEIGHTS });
      if (a.error || b.error) { console.log('qiva: règlement', day, (a.error || b.error).message); return; }
      if (a.data >= 0 || b.data >= 0) console.log(`qiva: jour ${day} réglé (seuil ${a.data}, classement ${b.data})`);
    }
    settledUpTo = today;
  }
  setInterval(() => { settlePast().catch((e) => console.log('qiva: règlement', e?.message)); }, 30 * 60 * 1000).unref?.();

  const balanceOf = async (playerId) => {
    const { data } = await supabase.from('qiva_ledger').select('delta').eq('player_id', playerId);
    return (data || []).reduce((s, r) => s + Number(r.delta), 0);
  };

  // Session de course : on la paie sur le solde de QIVA (le prix dépend de la course), puis on enchaîne les départs ;
  // le 3e échec termine la session et il faut en lancer une nouvelle (payée à nouveau) pour continuer. L'état se déduit des courses du jour (aucune table en plus).
  async function packState(playerId, day, level) {
    const c = cfg();
    const { data: runs } = await supabase.from('challenge_runs').select('id, status, won, started_at, level').eq('player_id', playerId).eq('day', day).order('started_at', { ascending: true });
    const list = (runs || []).filter((r) => r.level === level); let open = false, fails = 0;
    list.forEach((r, i) => {
      open = true;
      const last = i === list.length - 1;
      const failed = (r.status === 'finished' && !r.won) || r.status === 'rejected' || (r.status === 'active' && !last);   // course abandonnée = échec
      if (failed) fails += 1;
      if (fails >= c.packFails) { open = false; fails = 0; }
    });
    return { open, fails, used: list.length };
  }

  // --- Défi Moto du jour ---
  app.get('/api/challenges/moto/today', requireAuth, async (req, res) => {
    try {
      await settlePast();
      const day = utcDay(); const c = cfg();
      const { data: allRuns } = await supabase.from('challenge_runs').select('id, level').eq('player_id', req.playerId).eq('day', day);
      const runs = (allRuns || []).filter((r) => r.level === motoDaily(day).level);   // les essais classés ne comptent que la course du jour
      const { data: best } = await supabase.from('challenge_results').select('best_ticks').eq('player_id', req.playerId).eq('day', day).eq('challenge_id', 'moto-classement').maybeSingle();
      const d = motoDaily(day);
      const pk = await packState(req.playerId, day, d.level);
      const courses = await Promise.all(LEVELS.map(async (l, i) => { const st = await packState(req.playerId, day, i + 1); return { level: i + 1, name: l.name, price: c.sessionPrices[i], daily: i + 1 === d.level, open: st.open, fails: st.fails }; }));
      res.json({ courses, day, level: d.level, sessionQiva: c.sessionPrices[d.level - 1] ?? 10, sessionOpen: pk.open, sessionFails: pk.fails, sessionFailsMax: c.packFails, attemptsUsed: (runs || []).length, attemptsMax: c.attempts, bestTicks: best?.best_ticks ?? null, secondsToReset: secondsToReset(), pool: c.pool, maxWinners: c.maxWinners });
    } catch (e) { console.log('qiva: today', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.post('/api/challenges/moto/start', requireAuth, async (req, res) => {
    try {
      await settlePast();
      const day = utcDay(); const c = cfg(); const d = motoDaily(day);
      // La course est choisie par le joueur (1 à 5). Seule la course du jour a un parcours identique pour tous, un classement et un lot.
      const level = req.body?.level === undefined ? d.level : Number(req.body.level);
      if (!Number.isInteger(level) || level < 1 || level > LEVELS.length) return res.status(400).json({ error: 'bad_request' });
      const isDaily = level === d.level;
      const { data: runs } = await supabase.from('challenge_runs').select('id, level').eq('player_id', req.playerId).eq('day', day);
      const mine = (runs || []).filter((r) => r.level === level).length;
      if (isDaily && mine >= c.attempts) return res.status(429).json({ error: 'no_attempts_left', attemptsMax: c.attempts });
      if (!isDaily && (runs || []).length >= 100) return res.status(429).json({ error: 'too_many_requests' });
      const pk = await packState(req.playerId, day, level);
      const price = c.sessionPrices[level - 1] ?? 10;
      let ref = null;
      if (!pk.open && price > 0) {   // pas de session en cours : on en lance une, payée sur le solde de QIVA
        ref = `ms:${randomUUID()}`;
        const { data: sp, error: se } = await supabase.rpc('qiva_spend', { p_player: req.playerId, p_amount: price, p_ref: ref });
        const sr = Array.isArray(sp) ? sp[0] : sp;
        if (se || !sr) { console.log('qiva: session', se?.message); return res.status(500).json({ error: 'database_error' }); }
        if (!sr.ok) return res.status(409).json({ error: 'not_enough_coins', sessionQiva: price });
      }
      const { data: run, error } = await supabase.from('challenge_runs')
        .insert({ player_id: req.playerId, day, challenge_id: isDaily ? 'moto-classement' : 'moto-libre', seed: isDaily ? d.seed : randomInt(1, 2 ** 31 - 1), level }).select('id, seed, level').single();
      if (error) {
        if (ref) await supabase.from('qiva_ledger').insert({ player_id: req.playerId, delta: price, kind: 'refund', ref: `r:${ref}` });   // session remboursée si la course n'a pas pu démarrer
        console.log('qiva: start', error.message); return res.status(500).json({ error: 'database_error' });
      }
      res.status(201).json({ charged: ref ? price : 0, sessionFails: pk.fails, sessionFailsMax: c.packFails, runId: run.id, seed: Number(run.seed), level: run.level, attemptsUsed: mine + 1, attemptsMax: c.attempts, daily: isDaily });
    } catch (e) { console.log('qiva: start', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.post('/api/challenges/moto/:id/finish', requireAuth, async (req, res) => {
    try {
      const { data: run } = await supabase.from('challenge_runs').select('id, player_id, day, seed, level, status, started_at').eq('id', req.params.id).maybeSingle();
      if (!run || run.player_id !== req.playerId) return res.status(404).json({ error: 'run_not_found' });
      if (run.status !== 'active') return res.status(409).json({ error: 'already_finished' });
      const inputs = cleanInputs(req.body?.inputs);
      if (!inputs) return res.status(400).json({ error: 'bad_inputs' });
      const r = replay({ seed: Number(run.seed), level: run.level, inputs });
      const elapsed = (Date.now() - new Date(run.started_at).getTime()) / 1000;
      // anti-triche : une course de N images ne peut pas être terminée en beaucoup moins de N/60 secondes réelles
      const tooFast = elapsed < (r.ticks / 60) * 0.8 - 2;
      const tooLong = elapsed > 3600;
      // le jour de la course compte : une course commencée la veille ne gagne rien (le règlement est déjà fait)
      const stale = run.day !== utcDay();
      const won = r.won && r.lives >= 1 && !tooFast && !tooLong && !stale;
      if (r.won && (tooFast || tooLong || stale)) console.log(`qiva: course rejetée (${tooFast ? 'trop rapide' : tooLong ? 'trop longue' : 'jour passé'}) ticks=${r.ticks} elapsed=${elapsed.toFixed(1)}`);
      const isDaily = run.level === motoDaily(run.day).level;   // seule la course du jour entre dans le classement et le lot
      const { data, error } = await supabase.rpc('challenge_finish', { p_run: run.id, p_player: req.playerId, p_ticks: r.ticks, p_won: won && isDaily, p_lives: r.lives, p_hits: r.hits });
      if (error) { console.log('qiva: finish', error.message); return res.status(500).json({ error: 'database_error' }); }
      const row = Array.isArray(data) ? data[0] : data;
      if (won && !isDaily) await supabase.from('challenge_runs').update({ won: true }).eq('id', run.id);   // victoire en course libre : notée, sans classement
      const pk2 = await packState(req.playerId, run.day, run.level);
      res.json({ sessionOpen: pk2.open, sessionFails: pk2.fails, sessionLost: !pk2.open && !won, sessionFailsMax: cfg().packFails, ok: true, won, daily: isDaily, ticks: r.ticks, lives: r.lives, stars: r.stars, bestTicks: row?.best ?? null, rejected: r.won && !won });
    } catch (e) { console.log('qiva: finish', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.get('/api/challenges/moto/board', requireAuth, async (req, res) => {
    try {
      const day = utcDay();
      const { data: rows } = await supabase.from('challenge_results').select('player_id, best_ticks, completed_at').eq('day', day).eq('challenge_id', 'moto-classement').order('best_ticks', { ascending: true }).order('completed_at', { ascending: true }).limit(500);
      const list = rows || [];
      const ids = list.slice(0, 20).map((r) => r.player_id);
      const names = {};
      if (ids.length) { const { data: ps } = await supabase.from('players').select('id, username').in('id', ids); for (const p of ps || []) names[p.id] = p.username; }
      const mine = list.findIndex((r) => r.player_id === req.playerId);
      res.json({ day, finishers: list.length, top: list.slice(0, 20).map((r, i) => ({ rank: i + 1, username: names[r.player_id] || '—', ticks: r.best_ticks, me: r.player_id === req.playerId })), myRank: mine >= 0 ? mine + 1 : null });
    } catch (e) { console.log('qiva: board', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  // --- Portefeuille QIVA ---
  app.get('/api/qiva/me', requireAuth, async (req, res) => {
    try {
      await settlePast();
      const c = cfg();
      const { data: w } = await supabase.from('qiva_wallets').select('address').eq('player_id', req.playerId).maybeSingle();
      const { data: wd } = await supabase.from('qiva_withdrawals').select('id, amount, status, tx_hash, created_at').eq('player_id', req.playerId).order('created_at', { ascending: false }).limit(10);
      const { data: led } = await supabase.from('qiva_ledger').select('delta, kind, created_at').eq('player_id', req.playerId).order('created_at', { ascending: false }).limit(20);
      let issuer = null;
      if (process.env.PI_TESTNET_DISTRIBUTOR_SECRET) { try { issuer = (await loadTokenKeys(loadSdk)).issuer.publicKey(); } catch { /* ignoré */ } }
      res.json({ code: tokenCode(), network: process.env.QIVA_MODE === 'internal' ? 'internal' : 'testnet', issuer, balance: await balanceOf(req.playerId), address: w?.address || null, minWithdraw: c.minWithdraw, dailyWithdraw: c.dailyWithdraw, withdrawals: wd || [], earnings: led || [] });
    } catch (e) { console.log('qiva: me', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.post('/api/qiva/address', requireAuth, async (req, res) => {
    const address = String(req.body?.address || '').trim();
    if (!validAddress(address)) return res.status(400).json({ error: 'bad_address' });
    const { error } = await supabase.from('qiva_wallets').upsert({ player_id: req.playerId, address, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'address_taken' });
      console.log('qiva: address', error.message); return res.status(500).json({ error: 'database_error' });
    }
    res.json({ ok: true, address });
  });

  app.post('/api/qiva/withdraw', requireAuth, async (req, res) => {
    const amount = Math.floor(Number(req.body?.amount));
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'bad_amount' });
    if (process.env.QIVA_MODE === 'internal' || !process.env.PI_TESTNET_DISTRIBUTOR_SECRET) return res.status(503).json({ error: 'not_configured' });
    const c = cfg();
    const { data: w } = await supabase.from('qiva_wallets').select('address').eq('player_id', req.playerId).maybeSingle();
    if (!w?.address) return res.status(400).json({ error: 'no_address' });
    let sdk, issuer, dist;
    try { ({ sdk, issuer, dist } = await loadTokenKeys(loadSdk)); } catch { return res.status(500).json({ error: 'invalid_keys' }); }
    const { Horizon, Asset, Operation, TransactionBuilder } = sdk;
    const server = new Horizon.Server(HORIZON);
    const asset = new Asset(tokenCode(), issuer.publicKey());
    // 1) le joueur doit avoir activé QIVA dans son Pi Wallet (ligne de confiance)
    try {
      const acc = await server.loadAccount(w.address);
      if (!acc.balances.some((b) => b.asset_code === asset.code && b.asset_issuer === issuer.publicKey())) return res.status(409).json({ error: 'no_trustline' });
    } catch (e) {
      if (e?.response?.status === 404) return res.status(409).json({ error: 'account_not_found' });
      console.log('qiva: horizon', e?.message); return res.status(502).json({ error: 'testnet_error' });
    }
    // 2) débit atomique du registre (contrôles : minimum, plafond du jour, solde, un retrait à la fois)
    const { data, error } = await supabase.rpc('qiva_withdraw_begin', { p_player: req.playerId, p_amount: amount, p_address: w.address, p_min: c.minWithdraw, p_daily_cap: c.dailyWithdraw });
    if (error) { console.log('qiva: begin', error.message); return res.status(500).json({ error: 'database_error' }); }
    const b = Array.isArray(data) ? data[0] : data;
    if (!b?.ok) return res.status(b?.reason === 'in_progress' ? 429 : 400).json({ error: b?.reason || 'refused', balance: Number(b?.balance ?? 0) });
    // 3) paiement depuis la réserve ; en cas d'échec le registre est remboursé
    try {
      const acc = await server.loadAccount(dist.publicKey());
      const fee = String(await server.fetchBaseFee());
      const tx = new TransactionBuilder(acc, { fee, networkPassphrase: PASSPHRASE })
        .addOperation(Operation.payment({ destination: w.address, asset, amount: String(amount) })).setTimeout(60).build();
      tx.sign(dist);
      const sent = await server.submitTransaction(tx);
      await supabase.rpc('qiva_withdraw_finish', { p_wid: b.wid, p_ok: true, p_tx: sent.hash, p_error: null });
      console.log(`qiva: retrait ${amount} ${tokenCode()} envoyé`);
      res.json({ ok: true, txHash: sent.hash, balance: Number(b.balance) });
    } catch (e) {
      const detail = JSON.stringify(e?.response?.data?.extras?.result_codes || e?.message || 'erreur').slice(0, 250);
      await supabase.rpc('qiva_withdraw_finish', { p_wid: b.wid, p_ok: false, p_tx: null, p_error: detail });
      console.log('qiva: retrait échoué (remboursé)', detail);
      res.status(502).json({ error: 'send_failed', refunded: true });
    }
  });
}
