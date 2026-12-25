// Mini base en mémoire qui imite la partie de l'API supabase-js utilisée par les routes du jeu.
import crypto from 'node:crypto';

export function createFake(seed = {}) {
  const db = {
    players: [], questions: [], games: [], game_answers: [], points_ledger: [], daily_challenges: [], aqua_wallets: [], aqua_sessions: [], pi_orders: [], qiva_ledger: [],
    ...seed,
  };
  let autoId = 1;

  function builder(table) {
    const st = { op: 'select', filters: [], patch: null, rows: null, order: null, limit: null, single: false, maybe: false, returning: false };
    const match = (r) => st.filters.every((f) => f(r));
    const run = () => {
      const rows = db[table];
      if (st.op === 'insert') {
        const inserted = [];
        for (const r of st.rows) {
          const row = { ...r };
          if (table === 'games') {
            row.id = row.id || crypto.randomUUID();
            row.started_at = row.started_at || new Date().toISOString();
            row.status = 'en_cours'; row.score = 0; row.correct_count = 0; row.xp_earned = 0; row.finished_at = null;
            const day = row.started_at.slice(0, 10);
            if (row.mode === 'defi_jour' && rows.some((g) => g.player_id === row.player_id && g.mode === 'defi_jour' && (g.level ?? 'mixte') === (row.level ?? 'mixte') && g.started_at.slice(0, 10) === day)) {
              return { data: null, error: { code: '23505', message: 'games_one_daily_per_day' } };
            }
          }
          if (table === 'game_answers') {
            if (rows.some((a) => a.game_id === row.game_id && a.position === row.position)) {
              return { data: null, error: { code: '23505', message: 'duplicate' } };
            }
            row.id = autoId++; row.answered_at = null; row.chosen_index = null; row.is_correct = null; row.time_ms = null;
          }
          if (table === 'aqua_sessions') {
            row.id = crypto.randomUUID(); row.status = 'active'; row.started_at = row.started_at || new Date().toISOString();
          }
          if (table === 'pi_orders') { row.id = crypto.randomUUID(); row.status = 'created'; row.payment_id = null; }
          if (table === 'daily_challenges' && rows.some((d) => d.challenge_date === row.challenge_date && (d.level ?? 'mixte') === (row.level ?? 'mixte'))) {
            return { data: null, error: { code: '23505', message: 'duplicate' } };
          }
          rows.push(row); inserted.push(row);
        }
        return { data: inserted.map((x) => ({ ...x })), error: null };
      }
      if (st.op === 'update') {
        const hit = rows.filter(match);
        hit.forEach((r) => Object.assign(r, st.patch));
        return { data: hit.map((x) => ({ ...x })), error: null };
      }
      let out = rows.filter(match).map((x) => ({ ...x }));
      if (st.order) out.sort((a, b) => (a[st.order.col] > b[st.order.col] ? 1 : -1) * (st.order.asc ? 1 : -1));
      if (st.limit != null) out = out.slice(0, st.limit);
      return { data: out, error: null };
    };
    const finish = () => {
      const r = run();
      if (r.error) return r;
      if (st.single) return r.data.length === 1 ? { data: r.data[0], error: null } : { data: null, error: { code: 'PGRST116', message: 'no row' } };
      if (st.maybe) return { data: r.data[0] || null, error: null };
      return r;
    };
    const b = {
      select() { return b; },
      insert(rows) { st.op = 'insert'; st.rows = Array.isArray(rows) ? rows : [rows]; return b; },
      update(patch) { st.op = 'update'; st.patch = patch; return b; },
      eq(c, v) { st.filters.push((r) => r[c] === v); return b; },
      lt(c, v) { st.filters.push((r) => r[c] < v); return b; },
      gt(c, v) { st.filters.push((r) => r[c] > v); return b; },
      gte(c, v) { st.filters.push((r) => r[c] >= v); return b; },
      in(c, vs) { st.filters.push((r) => vs.includes(r[c])); return b; },
      is(c, v) { st.filters.push((r) => (v === null ? r[c] === null || r[c] === undefined : r[c] === v)); return b; },
      not(c, op, v) { if (op === 'is' && v === null) st.filters.push((r) => r[c] !== null && r[c] !== undefined); return b; },
      order(col, o = {}) { st.order = { col, asc: o.ascending !== false }; return b; },
      limit(n) { st.limit = n; return b; },
      single() { st.single = true; return b; },
      maybeSingle() { st.maybe = true; return b; },
      then(res, rej) { return Promise.resolve(finish()).then(res, rej); },
    };
    return b;
  }

  const wallet = (id) => {
    let w = db.aqua_wallets.find((x) => x.player_id === id);
    if (!w) { w = { player_id: id, coins: 120, weapon: 0, max_level: 1 }; db.aqua_wallets.push(w); }
    return w;
  };
  const qbal = (id) => db.qiva_ledger.filter((l) => l.player_id === id).reduce((a, l) => a + l.delta, 0);
  const rpcs = {
    qiva_balance_of: ({ p_player }) => qbal(p_player),
    qiva_spend: ({ p_player, p_amount, p_ref }) => {
      const bal = qbal(p_player);
      if (p_amount <= 0) return [{ ok: false, balance: bal }];
      if (db.qiva_ledger.some((l) => l.player_id === p_player && l.ref === p_ref)) return [{ ok: true, balance: bal }];
      if (bal < p_amount) return [{ ok: false, balance: bal }];
      db.qiva_ledger.push({ player_id: p_player, delta: -p_amount, kind: 'spend', ref: p_ref });
      return [{ ok: true, balance: bal - p_amount }];
    },
    aqua_wallet: ({ p_player }) => { const w = wallet(p_player); return [{ coins: w.coins, weapon: w.weapon, max_level: w.max_level }]; },
    aqua_spend: ({ p_player, p_amount }) => { const w = wallet(p_player); if (p_amount < 0 || w.coins < p_amount) return -1; w.coins -= p_amount; return w.coins; },
    aqua_earn: ({ p_player, p_amount }) => { const w = wallet(p_player); w.coins += Math.max(p_amount, 0); return w.coins; },
    aqua_buy_weapon: ({ p_player, p_weapon, p_price }) => {
      const w = wallet(p_player);
      if (w.weapon >= p_weapon) return [{ result: 'already', coins: w.coins, weapon: w.weapon }];
      if (w.coins < p_price) return [{ result: 'poor', coins: w.coins, weapon: w.weapon }];
      w.coins -= p_price; w.weapon = p_weapon;
      return [{ result: 'ok', coins: w.coins, weapon: w.weapon }];
    },
    aqua_settle: (a) => {
      const w = wallet(a.p_player);
      const s = db.aqua_sessions.find((x) => x.id === a.p_session && x.player_id === a.p_player && x.status === 'active');
      if (!s) return [{ settled: false, coins: w.coins, max_level: w.max_level }];
      Object.assign(s, { status: 'finished', finished_at: new Date().toISOString(), captures: a.p_captures, score: a.p_score,
        boss_defeated: a.p_boss, won: a.p_won, ticks: a.p_ticks, shots: a.p_shots, coins_earned: a.p_coins });
      w.coins += Math.max(a.p_coins, 0);
      w.max_level = Math.max(w.max_level, a.p_won ? a.p_level + 1 : 1);
      return [{ settled: true, coins: w.coins, max_level: w.max_level }];
    },
    aqua_refill: ({ p_player, p_amount, p_below, p_cooldown_minutes }) => {
      const w = wallet(p_player);
      if (w.coins >= p_below) return [{ result: 'not_needed', coins: w.coins, next_at: null }];
      if (w.last_refill && w.last_refill + p_cooldown_minutes * 60000 > Date.now()) return [{ result: 'wait', coins: w.coins, next_at: new Date(w.last_refill + p_cooldown_minutes * 60000).toISOString() }];
      w.coins += p_amount; w.last_refill = Date.now();
      return [{ result: 'ok', coins: w.coins, next_at: null }];
    },
    shop_credit_order: ({ p_order, p_payment, p_txid }) => {
      const o = db.pi_orders.find((x) => x.id === p_order); if (!o) return [{ credited: false, coins: 0 }];
      const w = wallet(o.player_id);
      if (o.status === 'completed') return [{ credited: false, coins: w.coins }];
      Object.assign(o, { status: 'completed', payment_id: o.payment_id || p_payment, txid: p_txid }); w.coins += o.coins;
      return [{ credited: true, coins: w.coins }];
    },
    category_counts: () => {
      const m = {};
      db.questions.filter((q) => q.status === 'publiee').forEach((q) => { m[q.category] = (m[q.category] || 0) + 1; });
      return Object.entries(m).map(([category, total]) => ({ category, total }));
    },
    pick_questions: ({ p_category, p_player, p_count }) => {
      const mine = new Set(db.games.filter((g) => g.player_id === p_player).map((g) => g.id));
      const last = new Map();
      (db.game_answers || []).filter((a) => mine.has(a.game_id)).forEach((a) => last.set(a.question_id, Math.max(last.get(a.question_id) || 0, new Date(a.served_at).getTime())));
      const live = db.questions.filter((q) => q.category === p_category && q.status === 'publiee');
      const pool = live.filter((q) => !last.has(q.id) || live.length < 60);
      return pool.sort((a, b) => ((last.get(a.id) ? 1 : 0) - (last.get(b.id) ? 1 : 0)) || ((last.get(a.id) || 0) - (last.get(b.id) || 0)) || (Math.random() - 0.5)).slice(0, p_count).map((q) => q.id);
    },
    unseen_counts: ({ p_player }) => {
      const mine = new Set(db.games.filter((g) => g.player_id === p_player).map((g) => g.id));
      const seen = new Set((db.game_answers || []).filter((a) => mine.has(a.game_id)).map((a) => a.question_id));
      const m = {}; const tot = {};
      db.questions.filter((q) => q.status === 'publiee').forEach((q) => { tot[q.category] = (tot[q.category] || 0) + 1; if (!seen.has(q.id)) m[q.category] = (m[q.category] || 0) + 1; });
      return Object.keys(tot).map((category) => ({ category, total: tot[category] < 60 ? tot[category] : (m[category] || 0) }));
    },
    award_xp: ({ p_player, p_amount, p_cap, p_game, p_reason }) => {
      const p = db.players.find((x) => x.id === p_player);
      const today = new Date().toISOString().slice(0, 10);
      if (p.xp_today_date !== today) { p.xp_today = 0; p.xp_today_date = today; }
      const granted = Math.max(0, Math.min(p_amount, p_cap - p.xp_today));
      p.xp += granted; p.xp_today += granted;
      if (granted > 0) db.points_ledger.push({ player_id: p_player, delta: granted, reason: p_reason, game_id: p_game, kind: 'xp', created_at: new Date().toISOString() });
      return [{ granted, total_xp: p.xp }];
    },
    xp_leaderboard: ({ p_days }) => {
      const since = p_days > 0 ? Date.now() - p_days * 86400000 : 0;
      const m = new Map();
      db.points_ledger.filter((l) => l.kind === 'xp' && new Date(l.created_at).getTime() >= since)
        .forEach((l) => m.set(l.player_id, (m.get(l.player_id) || 0) + l.delta));
      return [...m].map(([player_id, xp]) => ({ player_id, username: db.players.find((p) => p.id === player_id).username, xp }))
        .sort((a, b) => b.xp - a.xp);
    },
    player_category_stats: ({ p_player }) => {
      const mine = new Set(db.games.filter((g) => g.player_id === p_player).map((g) => g.id));
      const m = {};
      db.game_answers.filter((a) => mine.has(a.game_id) && a.answered_at).forEach((a) => {
        const q = db.questions.find((x) => x.id === a.question_id);
        m[q.category] = m[q.category] || { category: q.category, answered: 0, correct: 0 };
        m[q.category].answered += 1; if (a.is_correct) m[q.category].correct += 1;
      });
      return Object.values(m);
    },
  };

  return {
    db,
    from: builder,
    rpc: async (name, args) => ({ data: rpcs[name](args), error: null }),
  };
}
