import {
  CATEGORIES, MODES, PLAY_MODES, DAILY_XP_CAP,
  judgeAnswer, cheatFlag, scoreForAnswer, xpForAnswer, shuffledOrder, progress, quizTrophies, quizQiva, READY_WINDOW_MS, secondsFor,
} from './rules.js';

const isUuid = (s) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s);

// Limite simple : 6 parties lancées par minute et par joueur
const starts = new Map();
function tooManyStarts(playerId) {
  const now = Date.now();
  const list = (starts.get(playerId) || []).filter((t) => now - t < 60_000);
  list.push(now);
  starts.set(playerId, list);
  return list.length > 6;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of starts) if (!v.some((t) => now - t < 60_000)) starts.delete(k);
}, 5 * 60_000).unref();

// Temps réellement accordé pour une question (en secondes), selon le mode et l'horloge globale
function allowedSeconds(game, cfg, servedAtMs, level) {
  if (!cfg.totalSeconds) return secondsFor(cfg, level);
  const deadline = new Date(game.started_at).getTime() + cfg.totalSeconds * 1000;
  return Math.max(0, Math.min(cfg.seconds, (deadline - servedAtMs) / 1000));
}

// Langue demandée par le site (en-tête x-lang). Les questions ont une version anglaise facultative (colonnes *_en) ;
// si elle manque, ou si la migration n'est pas encore appliquée, on sert le français.
const langOf = (req) => (String(req?.get?.('x-lang') || '').toLowerCase() === 'en' ? 'en' : 'fr');
export function registerGameRoutes(app, { supabase, requireAuth }) {
  async function loadQuestion(id, cols, lang, enCols) {
    if (lang === 'en') {
      const r = await supabase.from('questions').select(`${cols}, ${enCols}`).eq('id', id).single();
      if (!r.error && r.data) return r.data;
    }
    const r = await supabase.from('questions').select(cols).eq('id', id).single();
    return r.data || null;
  }
  // La question envoyée au joueur ne contient JAMAIS la bonne réponse.
  const NOFUNDS = 'nofunds';
  async function serve(game, cfg, position, questionId, lang = 'fr') {
    // Chaque question d'une partie normale coûte du QIVA (débit idempotent : une même question n'est jamais payée deux fois)
    if (quizQiva() > 0 && PLAY_MODES.includes(game.mode)) {
      const { data: sp, error: se } = await supabase.rpc('qiva_spend', { p_player: game.player_id, p_amount: quizQiva(), p_ref: `qz:${game.id}:${position}` });
      const r = Array.isArray(sp) ? sp[0] : sp;
      if (se || !r) return null;
      if (!r.ok) return NOFUNDS;
    }
    const q = await loadQuestion(questionId, 'id, category, level, question, options', lang, 'question_en, options_en');
    if (!q) return null;
    const qText = lang === 'en' && q.question_en ? q.question_en : q.question;
    const qOpts = lang === 'en' && Array.isArray(q.options_en) && q.options_en.length === 4 ? q.options_en : q.options;
    const order = shuffledOrder();
    const now = Date.now();
    const { error } = await supabase
      .from('game_answers')
      .insert({ game_id: game.id, position, question_id: q.id, option_order: order, served_at: new Date(now).toISOString() });
    if (error) return null;
    return {
      position,
      total: cfg.totalSeconds || cfg.lives ? null : game.question_ids.length,
      level: q.level,
      category: q.category,
      question: qText,
      options: order.map((i) => qOpts[i]),
      seconds: Math.ceil(allowedSeconds(game, cfg, now, q.level)),
      clockLeft: cfg.totalSeconds
        ? Math.max(0, Math.round((new Date(game.started_at).getTime() + cfg.totalSeconds * 1000 - now) / 1000))
        : null,
    };
  }

  app.get('/api/game/categories', requireAuth, async (req, res) => {
    const [{ data, error }, unseenRes] = await Promise.all([
      supabase.rpc('category_counts'),
      supabase.rpc('unseen_counts', { p_player: req.playerId }),
    ]);
    if (error) return res.status(500).json({ error: 'database_error' });
    const counts = Object.fromEntries((data || []).map((r) => [r.category, Number(r.total)]));
    // `questions` = celles que CE joueur n'a jamais vues (si la migration 017 n'est pas appliquée, on retombe sur le total)
    const unseen = unseenRes.error ? counts : Object.fromEntries((unseenRes.data || []).map((r) => [r.category, Number(r.total)]));
    res.json({ categories: CATEGORIES.map((id) => ({ id, questions: unseen[id] || 0, total: counts[id] || 0 })) });
  });

  app.get('/api/game/progress', requireAuth, async (req, res) => {
    const { data, error } = await supabase
      .from('players').select('xp, xp_today, xp_today_date').eq('id', req.playerId).single();
    if (error) return res.status(404).json({ error: 'player_not_found' });
    const today = new Date().toISOString().slice(0, 10);
    const xpToday = data.xp_today_date === today ? data.xp_today : 0;
    res.json({ ...progress(data.xp), xpToday, dailyCap: DAILY_XP_CAP });
  });

  // Classement : XP gagnée sur la période (all = depuis le début, week = 7 jours). Pseudo, niveau, XP seulement.
  app.get('/api/game/leaderboard', requireAuth, async (req, res) => {
    const period = req.query.period === 'week' ? 'week' : 'all';
    const { data, error } = await supabase.rpc('xp_leaderboard', { p_days: period === 'week' ? 7 : 0, p_limit: 10 });
    if (error) return res.status(500).json({ error: 'database_error' });
    // Le niveau se calcule sur l'XP totale du joueur, pas sur l'XP de la période
    const ids = (data || []).map((r) => r.player_id);
    const { data: totals } = ids.length ? await supabase.from('players').select('id, xp').in('id', ids) : { data: [] };
    const totalOf = Object.fromEntries((totals || []).map((t) => [t.id, t.xp]));
    res.json({
      period,
      players: (data || []).map((p, i) => ({
        rank: i + 1, username: p.username, xp: Number(p.xp), level: progress(totalOf[p.player_id] || 0).level, me: p.player_id === req.playerId,
      })),
    });
  });

  app.post('/api/game/start', requireAuth, async (req, res) => {
    const category = req.body?.category;
    const mode = req.body?.mode || 'solo';
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'bad_category' });
    if (!PLAY_MODES.includes(mode)) return res.status(400).json({ error: 'bad_mode' });
    if (tooManyStarts(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const cfg = MODES[mode];
    if (quizQiva() > 0) { // il faut au moins de quoi payer la première question
      const { data: bal } = await supabase.rpc('qiva_balance_of', { p_player: req.playerId });
      if (Number(bal ?? 0) < quizQiva()) return res.status(409).json({ error: 'not_enough_coins' });
    }

    const { data: ids, error: pickErr } = await supabase.rpc('pick_questions', {
      p_category: category, p_player: req.playerId, p_count: cfg.count,
    });
    if (pickErr) return res.status(500).json({ error: 'database_error' });
    if (!ids || ids.length < 3) return res.status(409).json({ error: 'not_enough_questions' });

    const { data: game, error } = await supabase
      .from('games')
      .insert({ player_id: req.playerId, category, level: 'mixte', mode, question_ids: ids })
      .select('id, started_at, question_ids')
      .single();
    if (error) {
      console.log(`game: création ${error.code || ''} ${error.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
    const first = await serve(game, cfg, 1, ids[0], langOf(req));
    if (first === NOFUNDS) return res.status(409).json({ error: 'not_enough_coins' });
    if (!first) return res.status(500).json({ error: 'database_error' });
    res.status(201).json({ gameId: game.id, mode, lives: cfg.lives, question: first, qivaPerQuestion: quizQiva() });
  });

  // Le joueur lit l'explication, puis appuie sur « Question suivante » : c'est là que son temps commence.
  // L'horloge reste celle du serveur. Le redémarrage n'est accepté qu'une fois par question, dans un délai borné,
  // et seulement tant que la question n'a pas reçu de réponse.
  app.post('/api/game/:id/ready', requireAuth, async (req, res) => {
    const gameId = req.params.id;
    const position = Number(req.body?.position);
    if (!isUuid(gameId) || !Number.isInteger(position)) return res.status(400).json({ error: 'bad_request' });
    const { data: game } = await supabase.from('games').select('*').eq('id', gameId).single();
    if (!game || game.player_id !== req.playerId) return res.status(404).json({ error: 'game_not_found' });
    if (game.status !== 'en_cours') return res.status(409).json({ error: 'game_finished' });
    const cfg = MODES[game.mode] || MODES.solo;
    const { data: row } = await supabase.from('game_answers').select('*').eq('game_id', gameId).eq('position', position).single();
    if (!row) return res.status(404).json({ error: 'question_not_served' });
    if (row.answered_at) return res.status(409).json({ error: 'already_answered' });
    const lq = await supabase.from('questions').select('level').eq('id', row.question_id).single();
    const level = lq.data?.level;
    const now = Date.now();
    let servedMs = new Date(row.served_at).getTime();
    // Pas de redémarrage en mode chrono (horloge globale), ni deux fois, ni après le délai de lecture
    if (!cfg.totalSeconds && !row.ready_at && now - servedMs <= READY_WINDOW_MS) {
      const iso = new Date(now).toISOString();
      const { data: upd, error: ue } = await supabase.from('game_answers')
        .update({ served_at: iso, ready_at: iso }).eq('id', row.id).is('answered_at', null).is('ready_at', null).select('id');
      if (!ue && upd?.length) servedMs = now;
    }
    res.json({
      seconds: Math.max(0, Math.ceil(allowedSeconds(game, cfg, servedMs, level) - (now - servedMs) / 1000)),
      clockLeft: cfg.totalSeconds ? Math.max(0, Math.round((new Date(game.started_at).getTime() + cfg.totalSeconds * 1000 - now) / 1000)) : null,
    });
  });

  app.post('/api/game/:id/answer', requireAuth, async (req, res) => {
    const gameId = req.params.id;
    const position = Number(req.body?.position);
    const choice = Number(req.body?.choice); // index affiché (0-3), -1 si temps écoulé
    const awayMs = Math.max(0, Math.min(Number(req.body?.awayMs) || 0, 600000)); // signal annoncé par le client, utilisé seulement contre lui
    if (!isUuid(gameId) || !Number.isInteger(position) || !Number.isInteger(choice) || choice < -1 || choice > 3) {
      return res.status(400).json({ error: 'bad_request' });
    }

    const { data: game } = await supabase.from('games').select('*').eq('id', gameId).single();
    if (!game || game.player_id !== req.playerId) return res.status(404).json({ error: 'game_not_found' });
    if (game.status !== 'en_cours') return res.status(409).json({ error: 'game_finished' });
    const cfg = MODES[game.mode] || MODES.solo;

    const { data: row } = await supabase
      .from('game_answers').select('*').eq('game_id', gameId).eq('position', position).single();
    if (!row) return res.status(404).json({ error: 'question_not_served' });
    if (row.answered_at) return res.status(409).json({ error: 'already_answered' });

    const q = await loadQuestion(row.question_id, 'level, options, correct_index, explanation, source_url', langOf(req), 'explanation_en');
    if (!q) return res.status(500).json({ error: 'database_error' });

    // Horloge du serveur : le client ne fournit jamais le temps écoulé.
    const now = new Date();
    const servedMs = new Date(row.served_at).getTime();
    const elapsedMs = now.getTime() - servedMs;
    const seconds = allowedSeconds(game, cfg, servedMs, q.level);
    const chosenOriginal = choice >= 0 ? row.option_order[choice] : -1;
    const { correct, timedOut } = judgeAnswer({ chosenIndex: chosenOriginal, correctIndex: q.correct_index, elapsedMs, seconds });
    const flag = cheatFlag(correct, elapsedMs, awayMs);

    // Verrou : la ligne n'est mise à jour que si elle n'a pas déjà été répondue.
    const { data: locked, error: lockErr } = await supabase
      .from('game_answers')
      .update({ chosen_index: choice >= 0 ? choice : null, is_correct: correct, time_ms: elapsedMs, away_ms: Math.round(awayMs), flag, answered_at: now.toISOString() })
      .eq('id', row.id).is('answered_at', null).select('id');
    if (lockErr || !locked?.length) return res.status(409).json({ error: 'already_answered' });

    const { data: answers } = await supabase
      .from('game_answers').select('is_correct, time_ms, question_id, flag').eq('game_id', gameId).not('answered_at', 'is', null);
    const wrong = (answers || []).filter((a) => !a.is_correct).length;
    const livesLeft = cfg.lives ? Math.max(0, cfg.lives - wrong) : null;
    const clockOver = cfg.totalSeconds
      ? now.getTime() >= new Date(game.started_at).getTime() + cfg.totalSeconds * 1000 - 500
      : false;
    const total = game.question_ids.length;
    let finished = position >= total || livesLeft === 0 || clockOver;
    let noFunds = false;

    const body = {
      correct,
      timedOut,
      correctIndex: row.option_order.indexOf(q.correct_index), // index affiché de la bonne réponse
      explanation: langOf(req) === 'en' && q.explanation_en ? q.explanation_en : q.explanation,
      source: q.source_url,
      gainedScore: flag ? 0 : scoreForAnswer(correct, elapsedMs, cfg.seconds),
      gainedXp: flag ? 0 : xpForAnswer(correct, q.level) * (cfg.xpMultiplier || 1),
      flag,
      lives: livesLeft,
    };
    // Points de la partie en cours et trophées (seuils de points ; la partie continue après chaque trophée)
    let runScore = 0;
    for (const a of answers || []) if (a.is_correct && !a.flag) runScore += scoreForAnswer(true, a.time_ms, cfg.seconds);
    body.score = runScore; body.trophies = quizTrophies(runScore); body.newTrophy = quizTrophies(runScore) > quizTrophies(runScore - body.gainedScore);

    if (!finished) {
      const next = await serve(game, cfg, position + 1, game.question_ids[position], langOf(req));
      if (next === NOFUNDS) { finished = true; noFunds = true; }
      else if (!next) return res.status(500).json({ error: 'database_error' });
      else return res.json({ ...body, finished: false, next });
    }

    // Fin de partie : le résultat se calcule à partir des réponses enregistrées.
    const { data: qs } = await supabase.from('questions').select('id, level').in('id', game.question_ids);
    const levelOf = Object.fromEntries((qs || []).map((x) => [x.id, x.level]));
    let score = 0, xp = 0, right = 0;
    for (const a of answers || []) {
      if (a.is_correct) {
        right += 1;
        if (a.flag) continue; // réponse suspecte : comptée juste, mais sans score ni XP
        score += scoreForAnswer(true, a.time_ms, cfg.seconds);
        xp += xpForAnswer(true, levelOf[a.question_id]) * (cfg.xpMultiplier || 1);
      }
    }
    const { data: award, error: awardErr } = await supabase
      .rpc('award_xp', { p_player: req.playerId, p_amount: xp, p_cap: DAILY_XP_CAP, p_game: gameId, p_reason: `partie_${game.mode}` });
    if (awardErr) {
      console.log(`game: xp ${awardErr.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
    const granted = award?.[0]?.granted ?? 0;
    const totalXp = award?.[0]?.total_xp ?? 0;
    await supabase.from('games').update({
      status: 'terminee', score, correct_count: right, xp_earned: granted, finished_at: now.toISOString(),
    }).eq('id', gameId);

    const reason = noFunds ? 'qiva' : livesLeft === 0 ? 'vies' : clockOver ? 'temps' : 'questions';
    res.json({
      ...body,
      finished: true,
      result: {
        mode: game.mode, reason, score, trophies: quizTrophies(score), correct: right, answered: (answers || []).length,
        xpEarned: granted, xpCapped: granted < xp, progress: progress(totalXp),
      },
    });
  });

  // ---------- Défi du jour ----------
  const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);
  const secondsToMidnight = () => {
    const n = new Date();
    return Math.ceil((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000);
  };
  // Défis du jour : « mixte » (celui du classement) et un défi par niveau de difficulté.
  const DAILY_LEVELS = ['debutant', 'intermediaire', 'avance', 'expert'];
  const dailyLevel = (v) => (DAILY_LEVELS.includes(v) ? v : 'mixte');
  async function todaysDailyAttempt(playerId, level = 'mixte') {
    const { data } = await supabase
      .from('games').select('id, status, score')
      .eq('player_id', playerId).eq('mode', 'defi_jour').eq('level', level).gte('started_at', `${utcDay()}T00:00:00Z`).maybeSingle();
    return data || null;
  }
  async function dailyQuestionIds(level = 'mixte') {
    const date = utcDay();
    const read = () => supabase.from('daily_challenges').select('question_ids').eq('challenge_date', date).eq('level', level).maybeSingle();
    let { data } = await read();
    if (data) return data.question_ids;
    let q = supabase.from('questions').select('id').eq('status', 'publiee');
    if (level !== 'mixte') q = q.eq('level', level);
    const { data: pool } = await q;
    const ids = (pool || []).map((x) => x.id);
    if (ids.length < (level === 'mixte' ? 5 : MODES.defi_jour.count)) return null;
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    await supabase.from('daily_challenges').insert({ challenge_date: date, level, question_ids: ids.slice(0, MODES.defi_jour.count) });
    ({ data } = await read()); // si deux joueurs créent le défi en même temps, une seule version est gardée
    return data?.question_ids || null;
  }

  app.get('/api/game/daily', requireAuth, async (req, res) => {
    const attempt = await todaysDailyAttempt(req.playerId, dailyLevel(req.query.level));
    res.json({
      questions: MODES.defi_jour.count,
      xpMultiplier: MODES.defi_jour.xpMultiplier,
      played: Boolean(attempt),
      finished: attempt?.status === 'terminee',
      score: attempt?.status === 'terminee' ? attempt.score : null,
      resetsInSeconds: secondsToMidnight(),
    });
  });

  // État des défis par niveau : disponible (assez de questions), déjà joué, score.
  app.get('/api/game/daily/levels', requireAuth, async (req, res) => {
    const out = {};
    for (const lv of DAILY_LEVELS) {
      const attempt = await todaysDailyAttempt(req.playerId, lv);
      const { count } = await supabase.from('questions').select('id', { count: 'exact', head: true }).eq('status', 'publiee').eq('level', lv);
      out[lv] = { available: (count ?? 0) >= MODES.defi_jour.count, played: Boolean(attempt), finished: attempt?.status === 'terminee', score: attempt?.status === 'terminee' ? attempt.score : null };
    }
    res.json({ levels: out, resetsInSeconds: secondsToMidnight() });
  });

  app.post('/api/game/daily/start', requireAuth, async (req, res) => {
    if (tooManyStarts(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    const level = dailyLevel(req.body?.level);
    if (await todaysDailyAttempt(req.playerId, level)) return res.status(409).json({ error: 'daily_already_played' });
    const ids = await dailyQuestionIds(level);
    if (!ids) return res.status(409).json({ error: 'not_enough_questions' });
    const cfg = MODES.defi_jour;
    const { data: game, error } = await supabase
      .from('games')
      .insert({ player_id: req.playerId, category: 'mixte', level, mode: 'defi_jour', question_ids: ids })
      .select('id, started_at, question_ids')
      .single();
    if (error) {
      // l'index unique bloque une deuxième tentative lancée au même instant
      if (error.code === '23505') return res.status(409).json({ error: 'daily_already_played' });
      console.log(`game: défi ${error.code || ''} ${error.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
    const first = await serve(game, cfg, 1, ids[0], langOf(req));
    if (!first) return res.status(500).json({ error: 'database_error' });
    res.status(201).json({ gameId: game.id, mode: 'defi_jour', lives: null, question: first });
  });

  // ---------- Récompenses : déduites de l'historique réel, sans table à part ----------
  const BADGES = [
    { id: 'premiere_partie', title: 'Première partie', description: 'Terminer une première partie.', image: 'trophee-or' },
    { id: 'explorateur', title: 'Explorateur', description: 'Terminer des parties dans 2 catégories différentes.', image: 'badge-expert' },
    { id: 'sans_faute', title: 'Sans faute', description: 'Réussir une partie Solo ou un défi du jour sans aucune erreur (5 questions minimum).', image: 'trophee-or' },
    { id: 'defi_du_jour', title: 'Défi relevé', description: 'Terminer un défi du jour.', image: 'trophee-or' },
    { id: 'survivant', title: 'Survivant', description: 'Donner 10 bonnes réponses dans une partie Survie.', image: 'badge-expert' },
    { id: 'niveau_5', title: 'Niveau 5', description: 'Atteindre le niveau 5.', image: 'badge-expert' },
  ];
  app.get('/api/game/rewards', requireAuth, async (req, res) => {
    const [{ data: games }, { data: me }] = await Promise.all([
      supabase.from('games').select('mode, category, correct_count, question_ids').eq('player_id', req.playerId).eq('status', 'terminee'),
      supabase.from('players').select('xp').eq('id', req.playerId).single(),
    ]);
    const done = games || [];
    const cats = new Set(done.filter((g) => CATEGORIES.includes(g.category)).map((g) => g.category));
    const earned = {
      premiere_partie: done.length >= 1,
      explorateur: cats.size >= 2,
      sans_faute: done.some((g) => ['solo', 'defi_jour'].includes(g.mode) && g.question_ids.length >= 5 && g.correct_count === g.question_ids.length),
      defi_du_jour: done.some((g) => g.mode === 'defi_jour'),
      survivant: done.some((g) => g.mode === 'survie' && g.correct_count >= 10),
      niveau_5: progress(me?.xp || 0).level >= 5,
    };
    res.json({ badges: BADGES.map((b) => ({ ...b, earned: Boolean(earned[b.id]) })) });
  });

  // ---------- Missions du jour : progression réelle, aucune récompense automatique ----------
  app.get('/api/game/missions', requireAuth, async (req, res) => {
    const since = `${utcDay()}T00:00:00Z`;
    const { data: games } = await supabase
      .from('games').select('id, category, status').eq('player_id', req.playerId).gte('started_at', since);
    const today = games || [];
    const ids = today.map((g) => g.id);
    let answered = 0;
    if (ids.length) {
      const { data: rows } = await supabase.from('game_answers').select('id').in('game_id', ids).not('answered_at', 'is', null);
      answered = rows?.length || 0;
    }
    const cats = new Set(today.filter((g) => CATEGORIES.includes(g.category)).map((g) => g.category));
    const finished = today.filter((g) => g.status === 'terminee').length;
    const mk = (id, title, value, target) => ({ id, title, value: Math.min(value, target), target, done: value >= target });
    res.json({
      resetsInSeconds: secondsToMidnight(),
      missions: [
        mk('repondre_10', 'Répondre à 10 questions', answered, 10),
        mk('deux_categories', 'Jouer dans 2 catégories', cats.size, 2),
        mk('finir_partie', 'Terminer une partie', finished, 1),
      ],
    });
  });

  // ---------- Statistiques du joueur ----------
  app.get('/api/game/stats', requireAuth, async (req, res) => {
    const [{ data: cat }, { data: recent }, { data: finished }] = await Promise.all([
      supabase.rpc('player_category_stats', { p_player: req.playerId }),
      supabase.from('games').select('id, mode, category, score, correct_count, xp_earned, finished_at, question_ids')
        .eq('player_id', req.playerId).eq('status', 'terminee').order('finished_at', { ascending: false }).limit(8),
      supabase.from('games').select('score').eq('player_id', req.playerId).eq('status', 'terminee'),
    ]);
    const categories = (cat || []).map((c) => ({ category: c.category, answered: Number(c.answered), correct: Number(c.correct) }));
    const answered = categories.reduce((n, c) => n + c.answered, 0);
    const correct = categories.reduce((n, c) => n + c.correct, 0);
    res.json({
      games: (finished || []).length,
      answered, correct,
      accuracy: answered ? Math.round((correct / answered) * 100) : null,
      bestScore: (finished || []).reduce((m, g) => Math.max(m, g.score), 0),
      categories,
      recent: (recent || []).map((g) => ({
        id: g.id, mode: g.mode, category: g.category, score: g.score, correct: g.correct_count, xp: g.xp_earned, finishedAt: g.finished_at,
      })),
    });
  });
}
