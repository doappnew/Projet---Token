import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES, MODE_LABEL } from '../brand.js';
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

const REASONS = { vies: 'Plus de vies', temps: 'Temps écoulé', questions: 'Toutes les questions jouées', qiva: 'Plus de QIVA' };

function Result({ result, daily, onHome, onReplay }) {
  const xp = useCountUp(result.xpEarned);
  const rate = result.answered ? Math.round((result.correct / result.answered) * 100) : 0;
  return (
    <section className="result-card" aria-live="polite">
      <Img name="trophee-or" alt="Trophée ORQIVANA" width={160} height={150} />
      <span className="eyebrow">{daily ? 'DÉFI DU JOUR TERMINÉ' : 'PARTIE TERMINÉE'}</span>
      <h1>{rate >= 70 ? 'Bravo, joueur !' : 'Belle partie !'}</h1>
      <p>{REASONS[result.reason]} · {result.correct} bonne{result.correct > 1 ? 's' : ''} réponse{result.correct > 1 ? 's' : ''} sur {result.answered}</p>
      <div className="result-score">+{xp} <small>XP accordées par le serveur</small></div>
      {result.xpCapped && <p className="muted-text">Limite quotidienne de 600 XP atteinte : reviens demain !</p>}
      <div className="stat-grid compact">
        <div className="stat"><b>{result.score}</b><small>score</small></div>
        {result.trophies != null && !daily && <div className="stat"><b>{result.trophies} 🏆</b><small>trophées</small></div>}
        <div className="stat"><b>{rate} %</b><small>réussite</small></div>
        <div className="stat"><b>{result.progress.level}</b><small>niveau · {result.progress.rank}</small></div>
      </div>
      <XpBar p={result.progress} />
      <div className="result-actions">
        {!daily && <button className="gold-btn" onClick={onReplay}>Rejouer</button>}
        <button className={daily ? 'gold-btn' : 'ghost-btn'} onClick={onHome}>Retour à l’accueil</button>
      </div>
    </section>
  );
}

export default function Game({ token, category, mode, daily, onExit, onFinished }) {
  const cat = category ? CATEGORIES[category] : null;
  const [game, setGame] = useState(null);
  const [q, setQ] = useState(null);
  const [fb, setFb] = useState(null);
  const [picked, setPicked] = useState(-1);
  const [lives, setLives] = useState(null);
  const [pts, setPts] = useState({ score: 0, trophies: 0, qiva: 0 });
  const [clock, setClock] = useState(null);
  const [error, setError] = useState('');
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

  useEffect(() => {
    let alive = true;
    setGame(null); setQ(null); setFb(null); setPicked(-1); setResult(null); setShowResult(false); setError('');
    const req = daily
      ? api('/api/game/daily/start', { method: 'POST', token })
      : api('/api/game/start', { method: 'POST', token, body: { category, mode } });
    req.then((d) => {
      if (!alive) return;
      setGame({ gameId: d.gameId }); setQ(d.question); setLives(d.lives); setClock(d.question.clockLeft); setPts({ score: 0, trophies: 0, qiva: d.qivaPerQuestion || 0 });
    }).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [category, mode, daily, token, run]);

  async function answer(choice) {
    if (!game || !q || fb || busy) return;
    setBusy(true); setPicked(choice);
    const a = away.current;
    const awayMs = a.ms + (a.since ? Date.now() - a.since : 0);
    try {
      const d = await api(`/api/game/${game.gameId}/answer`, { method: 'POST', token, body: { position: q.position, choice, awayMs } });
      a.ms = 0; if (a.since) a.since = Date.now();
      setFb(d); setLives(d.lives); setPts((p) => ({ ...p, score: d.score ?? p.score, trophies: d.trophies ?? p.trophies }));
      nextRef.current = d.finished ? null : d.next;
      if (d.finished) setResult(d.result);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  // Compte à rebours : simple affichage. Le serveur juge avec sa propre horloge.
  useEffect(() => {
    if (!q || fb) return undefined;
    const end = Date.now() + q.seconds * 1000;
    const clockEnd = q.clockLeft != null ? Date.now() + q.clockLeft * 1000 : null;
    setLeft(q.seconds);
    const id = setInterval(() => {
      const remain = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(remain);
      if (clockEnd) setClock(Math.max(0, Math.ceil((clockEnd - Date.now()) / 1000)));
      if (remain <= 0) { clearInterval(id); answer(-1); }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fb]);

  function next() {
    if (fb?.finished) { onFinished?.(result); setShowResult(true); return; }
    setQ(nextRef.current); setFb(null); setPicked(-1);
  }

  const label = `${daily ? MODE_LABEL.defi_jour : `${cat?.label} · ${MODE_LABEL[mode]}`}`;
  const shell = (children) => (
    <div className="game-shell">
      <div className="quiz-wrap">{children}</div>
    </div>
  );

  if (error) {
    return shell(<div className="state" role="alert"><p>{error}</p><button className="ghost-btn" onClick={onExit}>Retour</button></div>);
  }
  if (showResult && result) return shell(<Result result={result} daily={daily} onHome={onExit} onReplay={() => setRun((n) => n + 1)} />);
  if (!q) return shell(<p className="state" role="status">Préparation de la partie…</p>);

  const pct = q.seconds ? (left / q.seconds) * 100 : 0;
  return shell(
    <>
      <div className="quiz-top">
        <button className="ghost-btn" onClick={onExit}>← Quitter</button>
        <span className="eyebrow">{label.toUpperCase()}</span>
        <b className="hud">
          <span>Question {q.position}{q.total ? ` / ${q.total}` : ''}</span>
          {lives != null && <span className="lives" aria-label={`${lives} vies`}>{'♥'.repeat(lives)}{'♡'.repeat(Math.max(0, 3 - lives))}</span>}
          {clock != null && <span>⏱ {clock} s</span>}
          {!daily && <span>Points {pts.score} · 🏆 {pts.trophies}</span>}
          {pts.qiva > 0 && <span>{pts.qiva} QIVA / question</span>}
        </b>
      </div>
      <div className="quiz-progress" aria-hidden="true"><i style={{ width: `${fb ? 0 : pct}%`, transition: 'width .25s linear' }} /></div>

      <div className={`quiz-card ${cat ? cat.tone : 'violet'}`}>
        <div className="quiz-mascot"><Img name="mascotte-orqivana" alt="" width={230} height={230} /></div>
        <div className="quiz-content">
          <span className="eyebrow">À TOI DE JOUER · {fb ? '' : `${left} s`}</span>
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
              <b>{fb.newTrophy ? `🏆 Trophée ${fb.trophies} atteint ! Félicitations ! ` : ''}{fb.correct ? (fb.flag ? '✓ Bonne réponse, mais aucune récompense : réponse trop rapide ou onglet quitté pendant la question.' : `✓ Bonne réponse ! +${fb.gainedXp} XP`) : fb.timedOut ? 'Temps écoulé' : 'Pas tout à fait !'}</b>
              <p>{fb.explanation}</p>
              {fb.source && <a href={fb.source} target="_blank" rel="noopener noreferrer">Source</a>}
              <button className="gold-btn" onClick={next}>{fb.finished ? 'Voir mon résultat' : 'Question suivante'} ➜</button>
            </div>
          )}
        </div>
      </div>
    </>,
  );
}
