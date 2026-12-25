import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES, catLabel, modeLabel } from '../brand.js';
import { useLang } from '../i18n.js';
import { Img, XpBar } from './ui.jsx';

function useCountUp(target, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !target) { setV(target); return undefined; }
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}


// Musique de fond douce (fichier « immersive », la plus régulière des pistes fournies). Volume bas, coupée en un clic, mémorisée.
function useBackgroundMusic() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem('orq_music') !== 'off'; } catch { return true; } });
  const el = useRef(null);
  useEffect(() => {
    const a = new Audio('/assets/audio/quiz-focus.mp3');
    a.loop = true; a.volume = 0.22; a.preload = 'auto'; el.current = a;
    const onVis = () => { if (document.hidden) a.pause(); else if (a.dataset.want === '1') a.play().catch(() => {}); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); a.pause(); a.src = ''; el.current = null; };
  }, []);
  useEffect(() => {
    const a = el.current; if (!a) return;
    a.dataset.want = on ? '1' : '0';
    if (on) a.play().catch(() => {}); else a.pause();
  }, [on]);
  // Certains navigateurs bloquent le son avant un geste : on relance au premier toucher
  useEffect(() => {
    const kick = () => { const a = el.current; if (a && a.dataset.want === '1' && a.paused && !document.hidden) a.play().catch(() => {}); };
    window.addEventListener('pointerdown', kick);
    return () => window.removeEventListener('pointerdown', kick);
  }, []);
  const toggle = () => setOn((v) => { const n = !v; try { localStorage.setItem('orq_music', n ? 'on' : 'off'); } catch { /* sans stockage */ } return n; });
  return [on, toggle];
}

// Effets de victoire / défaite : sons courts synthétisés (aucun fichier), coupés avec le bouton musique
let audioCtx = null;
function sfx(kind) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx; if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime;
    const note = (f, at, dur, type = 'triangle', vol = 0.18, to = null) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0 + at); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    };
    if (kind === 'win') { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.09, 0.28)); note(1318.5, 0.38, 0.45, 'sine', 0.14); }
    else if (kind === 'lose') { note(330, 0, 0.18, 'sawtooth', 0.1, 247); note(220, 0.16, 0.45, 'sawtooth', 0.1, 110); }
    else if (kind === 'time') { note(440, 0, 0.14, 'square', 0.07); note(330, 0.2, 0.3, 'square', 0.07); }
  } catch { /* son indisponible */ }
}
const CONFETTI = ['#ffd93a', '#5dff7a', '#4db3ff', '#ff6bd6', '#ff8a3c', '#ffffff'];
function Burst({ kind, streak }) {
  const pieces = React.useMemo(() => (kind === 'win' ? Array.from({ length: 36 }, (_, i) => ({
    left: Math.random() * 100, dx: (Math.random() - 0.5) * 160, delay: Math.random() * 0.25, dur: 1.1 + Math.random() * 0.9,
    color: CONFETTI[i % CONFETTI.length], size: 7 + Math.random() * 7, rot: Math.random() * 720,
  })) : []), [kind]);
  const { tr } = useLang();
  const text = kind === 'win'
    ? [tr('🎉 BRAVO !', '🎉 BRAVO!'), tr('Excellent !', 'Excellent!'), tr('Tu es en feu !', 'You are on fire!'), tr('Quel champion !', 'What a champion!')][Math.min(3, Math.max(0, streak - 1)) === 0 ? 0 : (streak % 3) + 1]
    : kind === 'time' ? tr('⏰ TEMPS ÉCOULÉ', '⏰ TIME IS UP') : tr('💥 RATÉ !', '💥 MISSED!');
  return (
    <div className={`fx fx-${kind}`} aria-hidden="true">
      {pieces.map((p, i) => <i key={i} className="confetti" style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.5, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, '--dx': `${p.dx}px`, '--rot': `${p.rot}deg` }} />)}
      <div className="fx-badge"><b>{text}</b>{kind === 'win' && streak >= 2 && <small>🔥 {tr(`${streak} d’affilée`, `${streak} in a row`)}</small>}{kind !== 'win' && <small>{tr('Regarde la bonne réponse et continue !', 'Check the right answer and keep going!')}</small>}</div>
    </div>
  );
}

const REASONS = { vies: ['Plus de vies', 'No lives left'], temps: ['Temps écoulé', 'Time is up'], questions: ['Toutes les questions jouées', 'All questions played'], qiva: ['Plus de QIVA', 'Out of QIVA'] };

function Result({ result, daily, onHome, onReplay, onRecharge }) {
  const { tr } = useLang();
  const xp = useCountUp(result.xpEarned);
  const rate = result.answered ? Math.round((result.correct / result.answered) * 100) : 0;
  return (
    <section className="result-card" aria-live="polite">
      <Img name="trophee-or" alt={tr('Trophée ORQIVANA', 'ORQIVANA trophy')} width={160} height={150} />
      <span className="eyebrow">{daily ? tr('DÉFI DU JOUR TERMINÉ', 'DAILY CHALLENGE FINISHED') : tr('PARTIE TERMINÉE', 'GAME OVER')}</span>
      <h1>{rate >= 70 ? tr('Bravo, joueur !', 'Well done, player!') : tr('Belle partie !', 'Nice game!')}</h1>
      <p>{tr(...(REASONS[result.reason] || ['', '']))} · {tr(`${result.correct} bonne${result.correct > 1 ? 's' : ''} réponse${result.correct > 1 ? 's' : ''} sur ${result.answered}`, `${result.correct} right answer${result.correct > 1 ? 's' : ''} out of ${result.answered}`)}</p>
      <div className="result-score">+{xp} <small>{tr('XP accordées par le serveur', 'XP granted by the server')}</small></div>
      {result.xpCapped && <p className="muted-text">{tr('Limite quotidienne de 600 XP atteinte : reviens demain !', 'Daily limit of 600 XP reached: come back tomorrow!')}</p>}
      <div className="stat-grid compact">
        <div className="stat"><b>{result.score}</b><small>{tr('score', 'score')}</small></div>
        {result.trophies != null && !daily && <div className="stat"><b>{result.trophies} 🏆</b><small>{tr('trophées', 'trophies')}</small></div>}
        <div className="stat"><b>{rate} %</b><small>{tr('réussite', 'success')}</small></div>
        <div className="stat"><b>{result.progress.level}</b><small>{tr('niveau', 'level')} · {result.progress.rank}</small></div>
      </div>
      <XpBar p={result.progress} />
      {onRecharge && (
        <div className="recharge-cta" role="note">
          <b>{daily ? tr('Envie de continuer ?', 'Want to keep playing?') : tr('Encore une partie ?', 'Another game?')}</b>
          <span>{daily ? tr('Ce défi était gratuit. Recharge du QIVA avec Pi pour jouer toutes les catégories.', 'This challenge was free. Top up QIVA with Pi to play every category.') : tr('Recharge du QIVA avec Pi pour ne jamais t’arrêter.', 'Top up QIVA with Pi so you never have to stop.')}</span>
          <button className="gold-btn glow" onClick={onRecharge}>{tr('⚡ Recharger avec Pi', '⚡ Top up with Pi')}</button>
        </div>
      )}
      <div className="result-actions">
        {!daily && <button className="gold-btn" onClick={onReplay}>{tr('Rejouer', 'Play again')}</button>}
        <button className={daily ? 'gold-btn' : 'ghost-btn'} onClick={onHome}>{tr('Retour à l’accueil', 'Back to home')}</button>
      </div>
    </section>
  );
}

export default function Game({ token, category, mode, daily, level, onExit, onFinished, onRecharge }) {
  const { tr, lang } = useLang();
  const cat = category ? CATEGORIES[category] : null;
  const [game, setGame] = useState(null);
  const [q, setQ] = useState(null);
  const [fb, setFb] = useState(null);
  const [picked, setPicked] = useState(-1);
  const [lives, setLives] = useState(null);
  const [pts, setPts] = useState({ score: 0, trophies: 0, qiva: 0 });
  const [clock, setClock] = useState(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const nextRef = useRef(null);
  // Temps passé hors de l'onglet pendant la question en cours (signal anti-triche, remis à zéro à chaque question)
  const away = useRef({ ms: 0, since: null });
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) away.current.since = Date.now();
      else if (away.current.since) { away.current.ms += Date.now() - away.current.since; away.current.since = null; }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const [run, setRun] = useState(0);
  const [frac, setFrac] = useState(100);
  const [burst, setBurst] = useState(null);
  const streak = useRef(0);
  const musicOn = useRef(true);
  const [music, toggleMusic] = useBackgroundMusic();
  musicOn.current = music;

  useEffect(() => {
    let alive = true;
    setGame(null); setQ(null); setFb(null); setPicked(-1); setResult(null); setShowResult(false); setError('');
    const req = daily
      ? api('/api/game/daily/start', { method: 'POST', token, body: level ? { level } : undefined })
      : api('/api/game/start', { method: 'POST', token, body: { category, mode } });
    req.then((d) => {
      if (!alive) return;
      setGame({ gameId: d.gameId }); setQ(d.question); setLives(d.lives); setClock(d.question.clockLeft); setPts({ score: 0, trophies: 0, qiva: d.qivaPerQuestion || 0 });
    }).catch((e) => { if (alive) { setError(e.message); setErrorCode(e.code || ''); } });
    return () => { alive = false; };
  }, [category, mode, daily, level, token, run]);

  function celebrate(d) {
    const kind = d.correct ? 'win' : d.timedOut ? 'time' : 'lose';
    streak.current = d.correct ? streak.current + 1 : 0;
    setBurst({ kind, n: Date.now(), streak: streak.current });
    if (musicOn.current) sfx(kind);
    try { navigator.vibrate?.(kind === 'win' ? [30, 40, 30] : [140]); } catch { /* vibration indisponible */ }
    setTimeout(() => setBurst((b) => (b && Date.now() - b.n >= 1700 ? null : b)), 1800);
  }

  async function answer(choice) {
    if (!game || !q || fb || busy) return;
    setBusy(true); setPicked(choice);
    const a = away.current;
    const awayMs = a.ms + (a.since ? Date.now() - a.since : 0);
    try {
      const d = await api(`/api/game/${game.gameId}/answer`, { method: 'POST', token, body: { position: q.position, choice, awayMs } });
      a.ms = 0; if (a.since) a.since = Date.now();
      celebrate(d);
      setFb(d); setLives(d.lives); setPts((p) => ({ ...p, score: d.score ?? p.score, trophies: d.trophies ?? p.trophies }));
      nextRef.current = d.finished ? null : d.next;
      if (d.finished) setResult(d.result);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  // Compte à rebours : simple affichage. Le serveur juge avec sa propre horloge.
  useEffect(() => {
    if (!q || fb) return undefined;
    const t0 = Date.now();
    const end = t0 + q.seconds * 1000;
    const clockEnd = q.clockLeft != null ? t0 + q.clockLeft * 1000 : null;
    setLeft(q.seconds); setFrac(100);
    const id = setInterval(() => {
      const ms = Math.max(0, end - Date.now());
      setLeft(Math.ceil(ms / 1000));
      setFrac(q.seconds ? (ms / (q.seconds * 1000)) * 100 : 0);
      if (clockEnd) setClock(Math.max(0, Math.ceil((clockEnd - Date.now()) / 1000)));
      if (ms <= 0) { clearInterval(id); answer(-1); }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fb]);

  // Le temps de la question suivante ne démarre qu'au clic : le serveur confirme combien de secondes il reste.
  async function next() {
    if (fb?.finished) { onFinished?.(result); setShowResult(true); return; }
    if (busy) return;
    setBusy(true);
    let nq = nextRef.current;
    try {
      const r = await api(`/api/game/${game.gameId}/ready`, { method: 'POST', token, body: { position: nq.position } });
      if (Number.isFinite(r.seconds)) nq = { ...nq, seconds: r.seconds, ...(r.clockLeft != null ? { clockLeft: r.clockLeft } : {}) };
    } catch { /* si la confirmation échoue, on garde le temps annoncé : le serveur reste juge */ }
    away.current = { ms: 0, since: document.hidden ? Date.now() : null };
    setQ(nq); setFb(null); setPicked(-1); setBusy(false); setBurst(null);
  }

  const label = `${daily ? modeLabel('defi_jour', lang) : `${catLabel(category, lang)} · ${modeLabel(mode, lang)}`}`;
  const shell = (children) => (
    <div className="game-shell">
      <div className="quiz-wrap">{children}</div>
    </div>
  );

  if (error) {
    return shell(<div className="state" role="alert"><p>{error}</p>{['not_enough_coins', 'daily_already_played'].includes(errorCode) && onRecharge && <button className="gold-btn glow" onClick={onRecharge}>{tr('⚡ Recharger avec Pi', '⚡ Top up with Pi')}</button>}<button className="ghost-btn" onClick={onExit}>{tr('Retour', 'Back')}</button></div>);
  }
  if (showResult && result) return shell(<Result result={result} daily={daily} onHome={onExit} onReplay={() => setRun((n) => n + 1)} onRecharge={onRecharge} />);
  if (!q) return shell(<p className="state" role="status">{tr('Préparation de la partie…', 'Getting the game ready…')}</p>);

  const pct = frac;
  const tclass = pct > 50 ? 't-green' : pct > 25 ? 't-yellow' : 't-red';
  return shell(
    <>
      <div className="quiz-top">
        <button className="ghost-btn" onClick={onExit}>{tr('← Quitter', '← Quit')}</button>
        <button className="music-btn" onClick={toggleMusic} aria-pressed={music} aria-label={music ? tr('Couper la musique', 'Mute music') : tr('Activer la musique', 'Turn music on')}>{music ? '🔊' : '🔇'}</button>
        <span className="eyebrow">{label.toUpperCase()}</span>
        <b className="hud">
          <span>{tr('Question', 'Question')} {q.position}{q.total ? ` / ${q.total}` : ''}</span>
          {lives != null && <span className="lives" aria-label={`${lives} ${tr('vies', 'lives')}`}>{'♥'.repeat(lives)}{'♡'.repeat(Math.max(0, 3 - lives))}</span>}
          {clock != null && <span>⏱ {clock} s</span>}
          {!daily && <span>{tr('Points', 'Points')} {pts.score} · 🏆 {pts.trophies}</span>}
          {pts.qiva > 0 && <span>{pts.qiva} QIVA / {tr('question', 'question')}</span>}
        </b>
      </div>
      <div className="quiz-progress" aria-hidden="true"><i className={tclass} style={{ width: `${Math.max(0, Math.min(100, fb && fb.timedOut ? 0 : frac))}%` }} /></div>

      {burst && <Burst key={burst.n} kind={burst.kind} streak={burst.streak} />}
      <div className={`quiz-card ${cat ? cat.tone : 'violet'}${burst ? ` fx-card-${burst.kind}` : ''}`}>
        <div className="quiz-mascot"><Img name="mascotte-orqivana" alt="" width={230} height={230} /></div>
        <div className="quiz-content">
          <div className="quiz-head">
            {(q.category || category) && CATEGORIES[q.category || category] && <img className="quiz-emblem" src={`/assets/${CATEGORIES[q.category || category].img}.webp`} alt="" draggable="false" />}
            <div className="quiz-chips">
              <span>{catLabel(q.category || category, lang)}</span>
              {q.level && <span className={`lvl ${q.level}`}>{{ debutant: tr('Débutant', 'Beginner'), intermediaire: tr('Intermédiaire', 'Intermediate'), avance: tr('Avancé', 'Advanced'), expert: 'Expert' }[q.level] || q.level}</span>}
            </div>
            {!fb && q.seconds > 0 && <div className={`quiz-ring ${tclass}${pct <= 25 ? ' hot' : ''}`} style={{ '--p': `${Math.max(0, Math.min(100, pct))}%` }} aria-label={`${left} s`}><b>{left}</b></div>}
          </div>
          <span className="eyebrow">{tr('À TOI DE JOUER', 'YOUR TURN')}</span>
          <h1>{q.question}</h1>
          <div className="answer-grid">
            {q.options.map((text, i) => {
              let cls = 'answer-btn';
              if (fb) cls += i === fb.correctIndex ? ' correct' : i === picked ? ' wrong' : ' dim';
              return (
                <button key={i} className={cls} disabled={Boolean(fb) || busy} onClick={() => answer(i)}>
                  <b>{String.fromCharCode(65 + i)}</b>{text}
                </button>
              );
            })}
          </div>
          {fb && (
            <div className={`explanation ${fb.correct ? 'good' : 'bad'}`} role="status">
              <b>{fb.newTrophy ? tr(`🏆 Trophée ${fb.trophies} atteint ! Félicitations ! `, `🏆 Trophy ${fb.trophies} reached! Congratulations! `) : ''}{fb.correct ? (fb.flag ? tr('✓ Bonne réponse, mais aucune récompense : réponse trop rapide ou onglet quitté pendant la question.', '✓ Right answer, but no reward: answered too fast or left the tab during the question.') : tr(`✓ Bonne réponse ! +${fb.gainedXp} XP`, `✓ Right answer! +${fb.gainedXp} XP`)) : fb.timedOut ? tr('Temps écoulé', 'Time is up') : tr('Pas tout à fait !', 'Not quite!')}</b>
              <p>{fb.explanation}</p>
              {fb.source && <a href={fb.source} target="_blank" rel="noopener noreferrer">{tr('Source', 'Source')}</a>}
              <button className="gold-btn" onClick={next}>{fb.finished ? tr('Voir mon résultat', 'See my result') : tr('Question suivante', 'Next question')} ➜</button>
            </div>
          )}
        </div>
      </div>
    </>,
  );
}
