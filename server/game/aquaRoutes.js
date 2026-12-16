// ORQIVANA AQUA HUNT — routes serveur. Le serveur est l'autorité : il choisit la graine, rejoue la partie
// à partir des tirs du joueur et calcule lui-même captures, score, pièces virtuelles et XP.
import crypto from 'node:crypto';
import express from 'express';
import {
  WEAPONS, MIN_BUDGET, MAX_TICKS, TICK, W, H, MAX_LEVEL, levelConfig, replay,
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
    return { coins: w.coins, weapon: w.weapon, maxLevel: w.max_level };
  };

  app.get('/api/aqua/state', requireAuth, async (req, res) => {
    const w = await wallet(req.playerId);
    if (!w) return res.status(500).json({ error: 'database_error' });
    res.json({
      ...w, dev: await isDev(req.playerId), devRefill: DEV.refill,
      weapons: WEAPONS.map((x, i) => ({ id: i, name: x.name, power: x.power, cost: x.cost, price: x.price })),
      minBudget: MIN_BUDGET, refill: REFILL,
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
    const { data, error } = await supabase.rpc('aqua_buy_weapon', { p_player: req.playerId, p_weapon: id, p_price: WEAPONS[id].price });
    const r = data?.[0];
    if (error || !r) return res.status(500).json({ error: 'database_error' });
    if (r.result === 'already') return res.status(409).json({ error: 'already_owned' });
    if (r.result === 'poor') return res.status(409).json({ error: 'not_enough_coins' });
    res.json({ coins: r.coins, weapon: r.weapon });
  });

  app.post('/api/aqua/refill', requireAuth, async (req, res) => {
    if (await isDev(req.playerId)) { // développeur : pas d'attente, pas de condition
      const { data, error } = await supabase.rpc('aqua_earn', { p_player: req.playerId, p_amount: DEV.refill });
      if (error) return res.status(500).json({ error: 'database_error' });
      const w = await wallet(req.playerId);
      return res.json({ coins: w ? w.coins : data, granted: DEV.refill, dev: true });
    }
    const { data, error } = await supabase.rpc('aqua_refill', {
      p_player: req.playerId, p_amount: REFILL.amount, p_below: MIN_BUDGET, p_cooldown_minutes: REFILL.cooldownMin,
    });
    const r = data?.[0];
    if (error || !r) { console.log(`aqua: refill ${error?.message}`); return res.status(500).json({ error: 'database_error' }); }
    if (r.result === 'not_needed') return res.status(409).json({ error: 'refill_not_needed', coins: r.coins });
    if (r.result === 'wait') return res.status(429).json({ error: 'refill_wait', coins: r.coins, nextAt: r.next_at });
    res.json({ coins: r.coins, granted: REFILL.amount });
  });

  app.post('/api/aqua/sessions', requireAuth, async (req, res) => {
    const level = Number(req.body?.level);
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return res.status(400).json({ error: 'bad_request' });
    if (tooManyStarts(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const w = await wallet(req.playerId);
    if (!w) return res.status(500).json({ error: 'database_error' });
    if (level > w.maxLevel) return res.status(403).json({ error: 'level_locked' });

    // Le joueur joue avec TOUTES ses pièces : elles sont mises de côté au départ (donc brûlées si la partie n'est jamais
    // terminée), chaque balle en consomme (selon le lanceur), chaque capture en rapporte, le reste est rendu à la fin.
    // Sous le minimum, il faut recharger avant de jouer.
    if (w.coins < DEV.floor && await isDev(req.playerId)) { // développeur : jamais bloqué
      await supabase.rpc('aqua_earn', { p_player: req.playerId, p_amount: DEV.floor - w.coins }); w.coins = DEV.floor;
    }
    if (w.coins < MIN_BUDGET) return res.status(409).json({ error: 'not_enough_coins', needRefill: true });
    const budget = w.coins;
    const { data: left } = await supabase.rpc('aqua_spend', { p_player: req.playerId, p_amount: budget });
    if (left == null || left < 0) return res.status(409).json({ error: 'not_enough_coins', needRefill: true });
    const seed = crypto.randomInt(1, 2 ** 31 - 1);
    const { data: s, error } = await supabase
      .from('aqua_sessions')
      .insert({ player_id: req.playerId, level, weapon: w.weapon, seed, ammo: budget, packs: 0 })
      .select('id').single();
    if (error || !s) {
      await supabase.rpc('aqua_earn', { p_player: req.playerId, p_amount: budget }); // remboursement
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
        coinsEarned: (session.coins_earned ?? 0) - (session.ammo ?? 0), xpEarned: session.xp_earned ?? 0, wallet: w,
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
    const coins = Math.max(sim.budget, 0);
    const { data: st, error } = await supabase.rpc('aqua_settle', {
      p_session: id, p_player: req.playerId, p_captures: sim.captured, p_score: sim.score, p_boss: boss, p_won: won,
      p_ticks: sim.tick, p_shots: sim.shots, p_coins: coins, p_level: session.level,
    });
    const r = st?.[0];
    if (error || !r) { console.log(`aqua: settle ${error?.message}`); return res.status(500).json({ error: 'database_error' }); }
    if (!r.settled) { // une autre requête l'a déjà clôturée
      return res.status(409).json({ error: 'already_finished' });
    }
    const walletCoins = r.coins;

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
      captures: sim.captured, score: sim.score, shots: sim.shots, coinsEarned: net, earned, spent,
      xpEarned: granted, xpCapped: granted < wantXp,
      wallet: { coins: walletCoins, weapon: session.weapon, maxLevel: r.max_level },
      progress: totalXp != null ? progress(totalXp) : null,
    });
  });
}
