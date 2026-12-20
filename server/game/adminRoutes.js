// Espace administrateur : lecture seule (statistiques, joueurs, achats, gagnants, retraits).
// Admin = pseudo Pi vérifié listé dans ADMIN_USERNAMES (à défaut DEV_USERNAMES). Aucune clé ni donnée secrète n'est renvoyée.
const names = () => (process.env.ADMIN_USERNAMES || process.env.DEV_USERNAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const dayOf = (iso) => String(iso).slice(0, 10);
const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : null);

// Garde administrateur réutilisable par d'autres modules (même liste ADMIN_USERNAMES / DEV_USERNAMES).
export function makeAdminGuard(supabase) {
  return async (req, res, next) => {
    const list = names();
    if (list.length) {
      const { data } = await supabase.from('players').select('pi_username').eq('id', req.playerId).single();
      if (data?.pi_username && list.includes(String(data.pi_username).toLowerCase())) return next();
    }
    res.status(403).json({ error: 'forbidden' });
  };
}

export function registerAdminRoutes(app, { supabase, requireAuth }) {
  const isAdmin = async (playerId) => {
    const list = names(); if (!list.length) return false;
    const { data } = await supabase.from('players').select('pi_username').eq('id', playerId).single();
    return !!data?.pi_username && list.includes(String(data.pi_username).toLowerCase());
  };
  const guard = async (req, res, next) => { if (await isAdmin(req.playerId)) return next(); res.status(403).json({ error: 'forbidden' }); };
  const range = (req) => {
    const today = new Date().toISOString().slice(0, 10);
    const to = isDay(req.query.to) ? req.query.to : today;
    const from = isDay(req.query.from) ? req.query.from : new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    return { from, to, fromTs: `${from}T00:00:00Z`, toTs: `${to}T23:59:59.999Z` };
  };
  // lecture par pages de 1000 lignes (limite de l'API), jusqu'à 10 000 lignes
  const all = async (build) => {
    const out = [];
    for (let i = 0; i < 10; i += 1) {
      const { data, error } = await build().range(i * 1000, i * 1000 + 999);
      if (error) throw new Error(error.message);
      out.push(...(data || [])); if (!data || data.length < 1000) break;
    }
    return out;
  };
  const count = async (q) => { const { count: c } = await q; return c || 0; };
  const bump = (m, k, v = 1) => { m[k] = (m[k] || 0) + v; };

  app.get('/api/admin/me', requireAuth, async (req, res) => res.json({ admin: await isAdmin(req.playerId) }));

  app.get('/api/admin/summary', requireAuth, guard, async (req, res) => {
    try {
      const { from, to, fromTs, toTs } = range(req);
      const players = supabase.from('players');
      const [total, withPi, newIn, activeIn] = await Promise.all([
        count(players.select('id', { count: 'exact', head: true })),
        count(supabase.from('players').select('id', { count: 'exact', head: true }).not('pi_uid', 'is', null)),
        count(supabase.from('players').select('id', { count: 'exact', head: true }).gte('created_at', fromTs).lte('created_at', toTs)),
        count(supabase.from('players').select('id', { count: 'exact', head: true }).gte('last_seen_at', fromTs).lte('last_seen_at', toTs)),
      ]);
      const signups = await all(() => supabase.from('players').select('created_at').gte('created_at', fromTs).lte('created_at', toTs).order('created_at'));
      const signupsByDay = {}; for (const r of signups) bump(signupsByDay, dayOf(r.created_at));

      const orders = await all(() => supabase.from('pi_orders').select('player_id, pack_id, coins, amount_pi, status, completed_at, created_at').gte('created_at', fromTs).lte('created_at', toTs).order('created_at'));
      const paid = orders.filter((o) => o.status === 'completed');
      const salesByDay = {}, byPack = {}, byBuyer = {};
      for (const o of paid) { bump(salesByDay, dayOf(o.completed_at || o.created_at), Number(o.amount_pi)); bump(byPack, o.pack_id, 1); bump(byBuyer, o.player_id, Number(o.amount_pi)); }
      const topIds = Object.entries(byBuyer).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id);
      const nm = {};
      if (topIds.length) { const { data: ps } = await supabase.from('players').select('id, username').in('id', topIds); for (const p of ps || []) nm[p.id] = p.username; }

      const [quiz, aqua, motoRuns, motoToday] = await Promise.all([
        count(supabase.from('games').select('id', { count: 'exact', head: true }).gte('started_at', fromTs).lte('started_at', toTs)),
        count(supabase.from('aqua_sessions').select('id', { count: 'exact', head: true }).gte('started_at', fromTs).lte('started_at', toTs)),
        count(supabase.from('challenge_runs').select('id', { count: 'exact', head: true }).gte('started_at', fromTs).lte('started_at', toTs)),
        count(supabase.from('challenge_results').select('player_id', { count: 'exact', head: true }).eq('day', new Date().toISOString().slice(0, 10)).eq('challenge_id', 'moto-classement')),
      ]);

      const ledger = await all(() => supabase.from('qiva_ledger').select('delta, kind').order('id'));
      let issued = 0, withdrawn = 0, outstanding = 0;
      for (const l of ledger) { const d = Number(l.delta); outstanding += d; if (l.kind === 'challenge' || l.kind === 'adjust') issued += d; if (l.kind === 'withdraw') withdrawn += -d; if (l.kind === 'refund') withdrawn -= d; }
      res.json({
        period: { from, to },
        players: { total, withPi, newInPeriod: newIn, activeInPeriod: activeIn, signupsByDay },
        purchases: { completed: paid.length, created: orders.length, cancelled: orders.filter((o) => o.status === 'cancelled').length,
          totalPi: Math.round(paid.reduce((s, o) => s + Number(o.amount_pi), 0) * 10000) / 10000, totalCoins: paid.reduce((s, o) => s + o.coins, 0),
          byDay: salesByDay, byPack, topBuyers: topIds.map((id) => ({ username: nm[id] || '—', pi: byBuyer[id] })) },
        games: { quizGames: quiz, aquaSessions: aqua, motoDailyRuns: motoRuns, motoFinishersToday: motoToday },
        qiva: { issued, withdrawn, outstanding },
      });
    } catch (e) { console.log('admin: summary', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.get('/api/admin/players', requireAuth, guard, async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().replace(/[%,()]/g, '').slice(0, 30);
      let b = supabase.from('players').select('id, username, pi_username, xp, created_at, last_seen_at').order('created_at', { ascending: false }).limit(50);
      if (q) b = b.or(`username.ilike.%${q}%,pi_username.ilike.%${q}%`);
      const { data, error } = await b; if (error) throw new Error(error.message);
      res.json({ players: (data || []).map((p) => ({ username: p.username, piUsername: p.pi_username, xp: p.xp, createdAt: p.created_at, lastSeenAt: p.last_seen_at })) });
    } catch (e) { console.log('admin: players', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.get('/api/admin/purchases', requireAuth, guard, async (req, res) => {
    try {
      const { fromTs, toTs } = range(req);
      const { data, error } = await supabase.from('pi_orders').select('player_id, pack_id, coins, amount_pi, status, created_at, completed_at, txid').gte('created_at', fromTs).lte('created_at', toTs).order('created_at', { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      const ids = [...new Set((data || []).map((o) => o.player_id))]; const nm = {};
      if (ids.length) { const { data: ps } = await supabase.from('players').select('id, username').in('id', ids); for (const p of ps || []) nm[p.id] = p.username; }
      res.json({ orders: (data || []).map((o) => ({ username: nm[o.player_id] || '—', pack: o.pack_id, coins: o.coins, pi: Number(o.amount_pi), status: o.status, at: o.completed_at || o.created_at, txid: o.txid ? short(o.txid) : null })) });
    } catch (e) { console.log('admin: purchases', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  // Gagnants d'un jour : pseudos et montants QIVA (une fois le jour réglé, après minuit UTC)
  app.get('/api/admin/winners', requireAuth, guard, async (req, res) => {
    try {
      const day = isDay(req.query.day) ? req.query.day : new Date().toISOString().slice(0, 10);
      const out = { day, settled: {}, challenges: {} };
      const { data: st } = await supabase.from('qiva_settlements').select('challenge_id, pool, winners').eq('day', day);
      for (const s of st || []) out.settled[s.challenge_id] = { pool: Number(s.pool), winners: s.winners };
      for (const ch of ['moto-seuil', 'moto-classement']) {
        const { data: rs } = await supabase.from('challenge_results').select('player_id, best_ticks, completed_at').eq('day', day).eq('challenge_id', ch).order('best_ticks', { ascending: true }).order('completed_at', { ascending: true }).limit(200);
        const ids = (rs || []).map((r) => r.player_id); const nm = {}, amt = {};
        if (ids.length) {
          const { data: ps } = await supabase.from('players').select('id, username').in('id', ids); for (const p of ps || []) nm[p.id] = p.username;
          const { data: ls } = await supabase.from('qiva_ledger').select('player_id, delta').eq('ref', `ch:${day}:${ch}`).in('player_id', ids); for (const l of ls || []) amt[l.player_id] = Number(l.delta);
        }
        out.challenges[ch] = (rs || []).map((r, i) => ({ rank: i + 1, username: nm[r.player_id] || '—', seconds: Math.round((r.best_ticks / 60) * 10) / 10, qiva: amt[r.player_id] ?? null }));
      }
      res.json(out);
    } catch (e) { console.log('admin: winners', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.get('/api/admin/withdrawals', requireAuth, guard, async (req, res) => {
    try {
      const { data, error } = await supabase.from('qiva_withdrawals').select('player_id, amount, address, status, tx_hash, error, created_at').order('created_at', { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      const ids = [...new Set((data || []).map((o) => o.player_id))]; const nm = {};
      if (ids.length) { const { data: ps } = await supabase.from('players').select('id, username').in('id', ids); for (const p of ps || []) nm[p.id] = p.username; }
      res.json({ withdrawals: (data || []).map((w) => ({ username: nm[w.player_id] || '—', amount: Number(w.amount), address: short(w.address), status: w.status, tx: w.tx_hash ? short(w.tx_hash) : null, error: w.error, at: w.created_at })) });
    } catch (e) { console.log('admin: withdrawals', e?.message); res.status(500).json({ error: 'server_error' }); }
  });
}
