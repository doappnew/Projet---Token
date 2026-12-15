import {
  CATEGORIES, QUESTIONS_PER_GAME, QUESTION_SECONDS, DAILY_XP_CAP,
  judgeAnswer, scoreForAnswer, xpForAnswer, shuffledOrder, progress,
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

export function registerGameRoutes(app, { supabase, requireAuth }) {
  // La question envoyée au joueur ne contient JAMAIS la bonne réponse.
  async function serve(gameId, position, questionId) {
    const { data: q } = await supabase
      .from('questions')
      .select('id, category, level, question, options')
      .eq('id', questionId)
      .single();
    if (!q) return null;
    const order = shuffledOrder();
    const servedAt = new Date().toISOString();
    const { error } = await supabase
      .from('game_answers')
      .insert({ game_id: gameId, position, question_id: q.id, option_order: order, served_at: servedAt });
    if (error) return null;
    return {
      position,
      total: undefined,
      level: q.level,
      category: q.category,
      question: q.question,
      options: order.map((i) => q.options[i]),
      seconds: QUESTION_SECONDS,
    };
  }

  app.get('/api/game/categories', requireAuth, async (req, res) => {
    const { data, error } = await supabase.rpc('category_counts');
    if (error) return res.status(500).json({ error: 'database_error' });
    const counts = Object.fromEntries((data || []).map((r) => [r.category, Number(r.total)]));
    res.json({ categories: CATEGORIES.map((id) => ({ id, questions: counts[id] || 0 })) });
  });

  app.get('/api/game/progress', requireAuth, async (req, res) => {
    const { data, error } = await supabase
      .from('players').select('xp, xp_today, xp_today_date').eq('id', req.playerId).single();
    if (error) return res.status(404).json({ error: 'player_not_found' });
    const today = new Date().toISOString().slice(0, 10);
    const xpToday = data.xp_today_date === today ? data.xp_today : 0;
    res.json({ ...progress(data.xp), xpToday, dailyCap: DAILY_XP_CAP });
  });

  app.post('/api/game/start', requireAuth, async (req, res) => {
    const category = req.body?.category;
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'bad_category' });
    if (tooManyStarts(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });

    const { data: ids, error: pickErr } = await supabase.rpc('pick_questions', {
      p_category: category, p_player: req.playerId, p_count: QUESTIONS_PER_GAME,
    });
    if (pickErr) return res.status(500).json({ error: 'database_error' });
    if (!ids || ids.length < 3) return res.status(409).json({ error: 'not_enough_questions' });

    const { data: game, error } = await supabase
      .from('games')
      .insert({ player_id: req.playerId, category, level: 'mixte', mode: 'solo', question_ids: ids })
      .select('id')
      .single();
    if (error) {
      console.log(`game: création ${error.code || ''} ${error.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
    const first = await serve(game.id, 1, ids[0]);
    if (!first) return res.status(500).json({ error: 'database_error' });
    res.status(201).json({ gameId: game.id, total: ids.length, question: { ...first, total: ids.length } });
  });

  app.post('/api/game/:id/answer', requireAuth, async (req, res) => {
    const gameId = req.params.id;
    const position = Number(req.body?.position);
    const choice = Number(req.body?.choice); // index affiché (0-3), -1 si temps écoulé
    if (!isUuid(gameId) || !Number.isInteger(position) || !Number.isInteger(choice) || choice < -1 || choice > 3) {
      return res.status(400).json({ error: 'bad_request' });
    }

    const { data: game } = await supabase.from('games').select('*').eq('id', gameId).single();
    if (!game || game.player_id !== req.playerId) return res.status(404).json({ error: 'game_not_found' });
    if (game.status !== 'en_cours') return res.status(409).json({ error: 'game_finished' });

    const { data: row } = await supabase
      .from('game_answers').select('*').eq('game_id', gameId).eq('position', position).single();
    if (!row) return res.status(404).json({ error: 'question_not_served' });
    if (row.answered_at) return res.status(409).json({ error: 'already_answered' });

    const { data: q } = await supabase
      .from('questions').select('level, options, correct_index, explanation, source_url').eq('id', row.question_id).single();
    if (!q) return res.status(500).json({ error: 'database_error' });

    // Horloge du serveur : le client ne fournit jamais le temps écoulé.
    const now = new Date();
    const elapsedMs = now.getTime() - new Date(row.served_at).getTime();
    const chosenOriginal = choice >= 0 ? row.option_order[choice] : -1;
    const { correct, timedOut } = judgeAnswer({ chosenIndex: chosenOriginal, correctIndex: q.correct_index, elapsedMs });

    // Verrou : la ligne n'est mise à jour que si elle n'a pas déjà été répondue.
    const { data: locked, error: lockErr } = await supabase
      .from('game_answers')
      .update({ chosen_index: choice >= 0 ? choice : null, is_correct: correct, time_ms: elapsedMs, answered_at: now.toISOString() })
      .eq('id', row.id).is('answered_at', null).select('id');
    if (lockErr || !locked?.length) return res.status(409).json({ error: 'already_answered' });

    const total = game.question_ids.length;
    const body = {
      correct,
      timedOut,
      correctIndex: row.option_order.indexOf(q.correct_index), // index affiché de la bonne réponse
      explanation: q.explanation,
      source: q.source_url,
      gainedScore: scoreForAnswer(correct, elapsedMs),
      gainedXp: xpForAnswer(correct, q.level),
    };

    if (position < total) {
      const next = await serve(gameId, position + 1, game.question_ids[position]);
      if (!next) return res.status(500).json({ error: 'database_error' });
      return res.json({ ...body, finished: false, next: { ...next, total } });
    }

    // Dernière question : on calcule le résultat à partir des réponses enregistrées.
    const { data: answers } = await supabase
      .from('game_answers').select('is_correct, time_ms, question_id').eq('game_id', gameId);
    const { data: qs } = await supabase.from('questions').select('id, level').in('id', game.question_ids);
    const levelOf = Object.fromEntries((qs || []).map((x) => [x.id, x.level]));
    let score = 0, xp = 0, right = 0;
    for (const a of answers || []) {
      if (a.is_correct) {
        right += 1;
        score += scoreForAnswer(true, a.time_ms);
        xp += xpForAnswer(true, levelOf[a.question_id]);
      }
    }
    const { data: award, error: awardErr } = await supabase
      .rpc('award_xp', { p_player: req.playerId, p_amount: xp, p_cap: DAILY_XP_CAP, p_game: gameId });
    if (awardErr) {
      console.log(`game: xp ${awardErr.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
    const granted = award?.[0]?.granted ?? 0;
    const totalXp = award?.[0]?.total_xp ?? 0;
    await supabase.from('games').update({
      status: 'terminee', score, correct_count: right, xp_earned: granted, finished_at: now.toISOString(),
    }).eq('id', gameId);

    res.json({
      ...body,
      finished: true,
      result: { score, correct: right, total, xpEarned: granted, xpCapped: granted < xp, progress: progress(totalXp) },
    });
  });
}
