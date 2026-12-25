// Assistant d'aide : répond (en continu) aux questions sur le fonctionnement du jeu.
// Gemini si GEMINI_API_KEY est définie dans l'environnement du serveur ; sinon réponses de secours sans IA.
import { SYSTEM_PROMPT, FAQ, FALLBACK_FR, FALLBACK_EN, SUGGESTIONS } from './knowledge.js';

const MODELS = () => [process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'].filter(Boolean);
const DAILY_MAX = () => Math.max(1, Number(process.env.HELP_DAILY_MAX) || 30);
const MAX_CHARS = 400;

export function faqAnswer(text, lang) {
  const t = String(text || '').toLowerCase();
  let best = null, bestScore = 0;
  for (const f of FAQ) {
    const score = f.k.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
    if (score > bestScore) { best = f; bestScore = score; }
  }
  return best ? best[lang === 'en' ? 'en' : 'fr'] : (lang === 'en' ? FALLBACK_EN : FALLBACK_FR);
}

export function registerHelpRoutes(app, { requireAuth, fetchImpl = fetch }) {
  const perDay = new Map();     // `${joueur}:${jour}` -> nombre de messages
  const recent = new Map();     // joueur -> horodatages des dernières 60 s
  setInterval(() => { const d = new Date().toISOString().slice(0, 10); for (const k of perDay.keys()) if (!k.endsWith(d)) perDay.delete(k); }, 3600_000).unref();

  app.get('/api/help/info', requireAuth, (req, res) => {
    res.json({ ai: !!process.env.GEMINI_API_KEY, suggestions: SUGGESTIONS });
  });

  async function* gemini(message, history) {
    const key = process.env.GEMINI_API_KEY;
    const contents = [];
    for (const h of history) contents.push({ role: h.role === 'bot' ? 'model' : 'user', parts: [{ text: h.text }] });
    contents.push({ role: 'user', parts: [{ text: message }] });
    let lastErr = null;
    for (const model of MODELS()) {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), 20_000);
      let r;
      try {
        r = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
          method: 'POST', signal: ctl.signal,
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents, generationConfig: { maxOutputTokens: 400 } }),
        });
      } catch (e) { clearTimeout(to); lastErr = `réseau ${e.name}`; continue; }
      if (!r.ok) { clearTimeout(to); lastErr = `HTTP ${r.status} (${model})`; if (r.status === 404 || r.status === 400) continue; break; }
      let any = false, buf = '';
      const dec = new TextDecoder();
      try {
        for await (const chunk of r.body) {
          buf += dec.decode(chunk, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue;
            try {
              const j = JSON.parse(line.slice(5));
              const txt = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
              if (txt) { any = true; yield txt; }
            } catch { /* ligne incomplète */ }
          }
        }
      } finally { clearTimeout(to); }
      if (any) return;
      lastErr = `vide (${model})`;
    }
    console.log(`help: gemini indisponible — ${lastErr}`);
    throw new Error('ai_unavailable');
  }

  app.post('/api/help/ask', requireAuth, async (req, res) => {
    const message = String(req.body?.message || '').trim().slice(0, MAX_CHARS);
    const lang = req.body?.lang === 'en' ? 'en' : 'fr';
    if (!message) return res.status(400).json({ error: 'bad_request' });
    const now = Date.now();
    const rec = (recent.get(req.playerId) || []).filter((t) => now - t < 60_000);
    if (rec.length >= 8) return res.status(429).json({ error: 'too_many_requests' });
    rec.push(now); recent.set(req.playerId, rec);
    const dayKey = `${req.playerId}:${new Date().toISOString().slice(0, 10)}`;
    const used = perDay.get(dayKey) || 0;
    const history = (Array.isArray(req.body?.history) ? req.body.history : []).slice(-6)
      .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'bot')).map((h) => ({ role: h.role, text: h.text.slice(0, MAX_CHARS) }));
    // dernier tour = joueur, tours alternés (exigé par l'API)
    const clean = []; for (const h of history) if (!clean.length ? h.role === 'user' : h.role !== clean[clean.length - 1].role) clean.push(h);
    if (clean.length && clean[clean.length - 1].role === 'user') clean.pop();

    res.set({ 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    res.flushHeaders?.();
    if (process.env.GEMINI_API_KEY && used < DAILY_MAX()) {
      perDay.set(dayKey, used + 1);
      try {
        let sent = false;
        for await (const piece of gemini(message, clean)) { sent = true; res.write(piece); }
        if (sent) return res.end();
      } catch { /* secours ci-dessous */ }
    }
    const limit = process.env.GEMINI_API_KEY && used >= DAILY_MAX();
    const prefix = limit ? (lang === 'en' ? 'Daily AI limit reached. Here is a quick answer: ' : 'Limite quotidienne de l’IA atteinte. Réponse rapide : ') : '';
    res.end(prefix + faqAnswer(message, lang));
  });
}
