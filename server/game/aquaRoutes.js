// ORQIVANA AQUA HUNT — routes serveur. Le serveur est l'autorité : il choisit la graine, rejoue la partie
// à partir des tirs du joueur et calcule lui-même captures, score, pièces virtuelles et XP.
import crypto from 'node:crypto';
import express from 'express';
import {
  WEAPONS, MAX_TICKS, TICK, W, H, MAX_LEVEL, levelConfig, replay,
} from '../../shared/aquaSim.js';
import { DAILY_XP_CAP, progress } from './rules.js';

const isUuid = (s) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s);
const MAX_SHOTS = 40000;   // 5 tirs/s pendant 100 min au maximum
const MAX_SESSION_AGE_MS = 2 * 60 * 60 * 1000;   // une partie non terminée après 2 h est périmée
// Recharge TEMPORAIRE et gratuite (attente entre deux recharges). Elle sera remplacée par une recharge payée en Pi,
// avec montant décidé par le serveur et paiement vérifié, quand l'application sera validée par Pi.
export const REFILL = { amount: 150, cooldownMin: 60 };
// Mode développeur : les pseudos listés dans la variable d'environnement DEV_USERNAMES (séparés par des virgules,
// définie sur le serveur, jamais côté navigateur) ne sont jamais bloqués : recharge sans attente, solde remis à niveau.
export const DEV = { refill: 5000, floor: 1000 };
const devNames = () => (process.env.DEV_USERNAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
// LE QIVA SE DÉPENSE DANS LE JEU : le joueur engage une mise (en QIVA) avant de plonger ; chaque tir en coûte 1 (ou plus
// selon le lanceur). Ce qui n'est pas tiré lui est rendu à la fin. Les captures donnent des points et des trophées,
// jamais de QIVA (les gains de QIVA viennent des défis du jour, payés par la réserve).
export const MIN_STAKE = () => Math.max(1, Math.floor(Number(process.env.AQUA_MIN_STAKE) || 10));
export const MAX_STAKE = () => Math.max(MIN_STAKE(), Math.floor(Number(process.env.AQUA_MAX_STAKE) || 10000));
export const weaponQiva = (price) => Math.ceil(price / (Number(process.env.QIVA_COINS_PER_QIVA) || 200));
const TOLERANCE_S = 5;                           // marge sur la durée minimale d'une partie

// Limite simple : 10 sessions lancées par minute et par joueur
const starts = new Map();
function tooManyStarts(id) {
  const now = Date.now();
  const list = (starts.get(id) || []).filter((t) => now - t < 60_000);
  list.push(now); starts.set(id, list);
  return list.length > 10;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of starts) if (!v.some((t) => now - t < 60_000)) starts.delete(k);
}, 5 * 60_000).unref();

// XP de partie : calculée par le serveur ; le plafond quotidien commun (DAILY_XP_CAP) s'applique ensuite
export const aquaXp = ({ captures, won, boss }) => Math.min(120, captures * 3 + (won ? 20 : 0) + (boss ? 30 : 0));

export function registerAquaRoutes(app, { supabase, requireAuth }) {
  // Développeur = pseudo Pi VÉRIFIÉ par Pi (colonne pi_username, jamais un pseudo choisi librement).
  const isDev = async (playerId) => {
    const names = devNames(); if (!names.length) return false;
    const { data } = await supabase.from('players').select('pi_username').eq('id', playerId).single();
    return !!data?.pi_username && names.includes(String(data.pi_username).toLowerCase());
  };
  const wallet = async (playerId) => {
    const { data, error } = await supabase.rpc('aqua_wallet', { p_player: playerId });
    const w = data?.[0];
    if (error || !w) return null;
    if (w.weapon < WEAPONS.length - 1 && await isDev(playerId)) { // développeur : tous les pistolets débloqués
      await supabase.from('aqua_wallets').update({ weapon: WEAPONS.length - 1 }).eq('player_id', playerId);
      w.weapon = WEAPONS.length - 1;
    }
    const { data: q } = await supabase.rpc('qiva_balance_of', { p_player: playerId });
    return { coins: Number(q ?? 0), weapon: w.weapon, maxLevel: w.max_level };   // « coins » = solde de QIVA (nom gardé pour le client)
  };

  app.get('/api/aqua/state', requireAuth, async (req, res) => {
    const w = await wallet(req.playerId);
    if (!w) return res.status(500).json({ error: 'database_error' });
    res.json({
      ...w, dev: await isDev(req.playerId), devRefill: DEV.refill,
      weapons: WEAPONS.map((x, i) => ({ id: i, name: x.name, power: x.power, cost: x.cost, price: weaponQiva(x.price) })),
      minStake: MIN_STAKE(), maxStake: MAX_STAKE(), qiva: true, refill: REFILL,
      levels: Array.from({ length: Math.max(5, w.maxLevel) }, (_, i) => {
        const c = levelConfig(i + 1);
        return { level: i + 1, name: c.name, target: c.target, boss: c.boss, whales: c.whales };
      }),
    });
  });

  // Atelier : le prix vient du serveur, le débit est atomique
  app.post('/api/aqua/shop/weapon', requireAuth, async (req, res) => {
    const id = Number(req.body?.weapon);
    if (!Number.isInteger(id) || id < 1 || id >= WEAPONS.length) return res.status(400).json({ error: 'bad_request' });
    const w0 = await wallet(req.playerId);
    if (!w0) return res.status(500).json({ error: 'database_error' });
    if (w0.weapon >= id) return res.status(409).json({ error: 'already_owned' });
    const ref = `w:${req.playerId}:${id}`;
    const { data, error } = await supabase.rpc('qiva_spend', { p_player: req.playerId, p_amount: weaponQiva(WEAPONS[id].price), p_ref: ref });
    const r = Array.isArray(data) ? data[0] : data;
    if (error || !r) return res.status(500).json({ error: 'database_error' });
    if (!r.ok) return res.status(409).json({ error: 'not_enough_coins' });
    const { error: ue } = await supabase.from('aqua_wallets').update({ weapon: id, updated_at: new Date().toISOString() }).eq('player_id', req.playerId).lt('weapon', id);
    if (ue) { await supabase.from('qiva_ledger').insert({ player_id: req.playerId, delta: weaponQiva(WEAPONS[id].price), kind: 'refund', ref: `rw:${ref}` }); return res.status(500).json({ error: 'database_error' }); }
    res.json({ coins: Number(r.balance), weapon: id });
  });

  // Plus de recharge gratuite : l'essence (QIVA) s'obtient en π ou dans les défis du jour.
  app.post('/api/aqua/refill', requireAuth, (req, res) => res.status(410).json({ error: 'refill_disabled' }));

  app.post('/api/aqua/sessions', requireAuth, async (req, res) => {
    const level = Number(req.body?.level);
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return res.status(400).json({ error: 'bad_request' });
    if (tooManyStarts(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const w = await wallet(req.playerId);
    if (!w) return res.status(500).json({ error: 'database_error' });
    if (level > w.maxLevel) return res.status(403).json({ error: 'level_locked' });

    // La mise est débitée au départ ; le QIVA non tiré est rendu à la fin (sauf partie rejetée). Développeur : rien n'est débité.
    const dev = await isDev(req.playerId);
    const stake = req.body?.stake === undefined ? MIN_STAKE() : Number(req.body.stake);
    if (!Number.isInteger(stake) || stake < MIN_STAKE() || stake > MAX_STAKE()) return res.status(400).json({ error: 'bad_request' });
    const cost = stake;
    const budget = stake;
    const ref = `a:${crypto.randomUUID()}`;
    let left = w.coins;
    if (!dev) {
      const { data: sp, error: se } = await supabase.rpc('qiva_spend', { p_player: req.playerId, p_amount: cost, p_ref: ref });
      const r = Array.isArray(sp) ? sp[0] : sp;
      if (se || !r) { console.log(`aqua: spend ${se?.message}`); return res.status(500).json({ error: 'database_error' }); }
      if (!r.ok) return res.status(409).json({ error: 'not_enough_coins', needRefill: true });
      left = Number(r.balance);
    }
    const seed = crypto.randomInt(1, 2 ** 31 - 1);
    const { data: s, error } = await supabase
      .from('aqua_sessions')
      .insert({ player_id: req.playerId, level, weapon: w.weapon, seed, ammo: budget, packs: 0 })
      .select('id').single();
    if (error || !s) {
      if (!dev) await supabase.from('qiva_ledger').insert({ player_id: req.playerId, delta: cost, kind: 'refund', ref: `r:${ref}` }); // remboursement
      console.log(`aqua: session ${error?.message}`); return res.status(500).json({ error: 'database_error' });
    }
    res.status(201).json({ sessionId: s.id, seed, level, weapon: w.weapon, budget, ammo: budget, maxTicks: MAX_TICKS, coins: left });
  });

  app.post('/api/aqua/sessions/:id/finish', requireAuth, express.json({ limit: '3mb' }), async (req, res) => {
    const id = req.params.id;
    const { shots, endTick } = req.body || {};
    if (!isUuid(id) || !Array.isArray(shots) || shots.length > MAX_SHOTS || !Number.isInteger(endTick) || endTick < 0 || endTick > MAX_TICKS) {
      return res.status(400).json({ error: 'bad_request' });
    }
    let prev = 0;
    for (const s of shots) {
      if (!s || !Number.isInteger(s.t) || !Number.isInteger(s.x) || !Number.isInteger(s.y)
        || (s.w !== undefined && !Number.isInteger(s.w))
        || s.t < prev || s.t > endTick || s.x < 0 || s.x > W || s.y < 0 || s.y > H) return res.status(400).json({ error: 'bad_request' });
      prev = s.t;
    }

    const { data: session } = await supabase.from('aqua_sessions').select('*').eq('id', id).single();
    if (!session || session.player_id !== req.playerId) return res.status(404).json({ error: 'session_not_found' });
    if (session.status === 'finished') {
      // Renvoi réseau : on redonne le même résultat, sans recréditer quoi que ce soit.
      const w = await wallet(req.playerId);
      return res.json({
        repeated: true, won: session.won, captures: session.captures, score: session.score,
        coinsEarned: 0, xpEarned: session.xp_earned ?? 0, wallet: w,
      });
    }
    if (session.status !== 'active') return res.status(409).json({ error: 'session_rejected' });

    const reject = async (reason, status = 400) => {
      await supabase.from('aqua_sessions').update({ status: 'rejected', reject_reason: reason, finished_at: new Date().toISOString() })
        .eq('id', id).eq('status', 'active');
      console.log(`aqua: rejet ${reason} (session ${id})`);
      return res.status(status).json({ error: reason === 'expiree' ? 'session_expired' : 'inconsistent_result' });
    };
    const elapsedS = (Date.now() - new Date(session.started_at).getTime()) / 1000;
    if (elapsedS * 1000 > MAX_SESSION_AGE_MS) return reject('expiree', 410);
    if (elapsedS < endTick * TICK - TOLERANCE_S) return reject('trop_rapide');

    const sim = replay({ seed: session.seed, level: session.level, weapon: session.weapon, budget: session.ammo }, shots, endTick);
    if (sim.violation || sim.unusedShots > 0) return reject(sim.violation ? `tir_${sim.violation}` : 'tirs_invalides');

    const won = !!sim.objective; // objectif atteint à un moment de la partie (même si le joueur a continué après)
    const boss = sim.bossKilled;
    // Pièces virtuelles : le solde mis de côté au départ, moins les balles tirées, plus les captures = sim.budget (rendu).
    const earned = sim.score, spent = sim.spent, net = sim.budget - session.ammo;
    const coins = 0;   // plus de pièces rendues : le QIVA n'est jamais gagné en tirant
    const { data: st, error } = await supabase.rpc('aqua_settle', {
      p_session: id, p_player: req.playerId, p_captures: sim.captured, p_score: sim.score, p_boss: boss, p_won: won,
      p_ticks: sim.tick, p_shots: sim.shots, p_coins: coins, p_level: session.level,
    });
    const r = st?.[0];
    if (error || !r) { console.log(`aqua: settle ${error?.message}`); return res.status(500).json({ error: 'database_error' }); }
    if (!r.settled) { // une autre requête l'a déjà clôturée
      return res.status(409).json({ error: 'already_finished' });
    }
    // Le QIVA engagé mais non tiré revient au joueur (une seule fois : la clôture ci-dessus est atomique).
    const refunded = Math.max(0, Math.min(Math.floor(sim.budget), session.ammo));
    if (refunded > 0 && !(await isDev(req.playerId))) {
      const { error: re } = await supabase.from('qiva_ledger').insert({ player_id: req.playerId, delta: refunded, kind: 'refund', ref: `u:${id}` });
      if (re) console.log(`aqua: rendu ${re.message}`);
    }
    const w2 = await wallet(req.playerId); const walletCoins = w2 ? w2.coins : 0;

    const wantXp = aquaXp({ captures: sim.captured, won, boss });
    let granted = 0, totalXp = null;
    if (wantXp > 0) {
      const { data: xp, error: xpErr } = await supabase.rpc('award_xp', {
        p_player: req.playerId, p_amount: wantXp, p_cap: DAILY_XP_CAP, p_game: null, p_reason: 'aqua_hunt',
      });
      if (xpErr) console.log(`aqua: xp ${xpErr.message}`);
      granted = xp?.[0]?.granted ?? 0; totalXp = xp?.[0]?.total_xp ?? null;
      await supabase.from('aqua_sessions').update({ xp_earned: granted }).eq('id', id);
    }
    res.json({
      won, reason: sim.reason || (sim.status === 'playing' ? 'abandon' : null), boss,
      captures: sim.captured, score: sim.score, shots: sim.shots, coinsEarned: 0, earned, spent, trophies: sim.trophies, refunded, staked: session.ammo,
      xpEarned: granted, xpCapped: granted < wantXp,
      wallet: { coins: walletCoins, weapon: session.weapon, maxLevel: r.max_level },
      progress: totalXp != null ? progress(totalXp) : null,
    });
  });
}
