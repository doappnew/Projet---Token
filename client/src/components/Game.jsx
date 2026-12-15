import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES } from '../brand.js';
import { LevelRing } from './Hub.jsx';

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

const REASONS = { vies: 'Plus de vies', temps: 'Temps écoulé', questions: 'Toutes les questions jouées' };

function Result({ result, color, onHome, onReplay }) {
  const xp = useCountUp(result.xpEarned);
  const rate = result.answered ? Math.round((result.correct / result.answered) * 100) : 0;
  return (
    <div className="stage result" style={{ '--c': color }}>
      <div className="result-body">
        <div>
          <h2>Partie terminée</h2>
          <p className="muted">{REASONS[result.reason]} · {result.correct} bonne{result.correct > 1 ? 's' : ''} réponse{result.correct > 1 ? 's' : ''} sur {result.answered}</p>
          <div className="big">+{xp} XP</div>
          {result.xpCapped && <p className="muted">Limite quotidienne d’XP atteinte : reviens demain !</p>}
          <div className="stats">
            <div><b>{result.score}</b>score</div>
            <div><b>{rate} %</b>réussite</div>
          </div>
        </div>
        <div className="result-side">
          <LevelRing p={result.progress} size={120} />
          <div className="rank">{result.progress.rank}</div>
          <button className="btn" onClick={onReplay}>Rejouer</button>
          <button className="btn ghost" onClick={onHome}>Accueil</button>
        </div>
      </div>
    </div>
  );
}

export default function Game({ token, category, mode, onExit, onFinished }) {
  const cat = CATEGORIES[category];
  const [game, setGame] = useState(null);
  const [q, setQ] = useState(null);
  const [fb, setFb] = useState(null);
  const [picked, setPicked] = useState(-1);
  const [lives, setLives] = useState(null);
  const [clock, setClock] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const nextRef = useRef(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    setGame(null); setQ(null); setFb(null); setPicked(-1); setResult(null); setShowResult(false); setError('');
    api('/api/game/start', { method: 'POST', token, body: { category, mode } })
      .then((d) => {
        if (!alive) return;
        setGame({ gameId: d.gameId });
        setQ(d.question); setLives(d.lives); setClock(d.question.clockLeft);
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [category, mode, token, run]);

  async function answer(choice) {
    if (!game || !q || fb || busy) return;
    setBusy(true); setPicked(choice);
    try {
      const d = await api(`/api/game/${game.gameId}/answer`, { method: 'POST', token, body: { position: q.position, choice } });
      setFb(d); setLives(d.lives);
      nextRef.current = d.finished ? null : d.next;
      if (d.finished) setResult(d.result);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  // Compte à rebours : affichage seulement. Le serveur juge avec sa propre horloge.
  const [left, setLeft] = useState(0);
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

  if (error) {
    return (
      <div className="stage center-msg"><p className="err">{error}</p><button className="btn ghost" style={{ maxWidth: 240 }} onClick={onExit}>Retour</button></div>
    );
  }
  if (showResult && result) return <Result result={result} color={cat.color} onHome={onExit} onReplay={() => setRun((n) => n + 1)} />;
  if (!q) return <div className="stage center-msg"><p className="muted">Préparation de la partie…</p></div>;

  const pct = q.seconds ? (left / q.seconds) * 100 : 0;
  return (
    <div className="stage play" style={{ '--c': cat.color }}>
      <header className="play-top">
        <button className="x" onClick={onExit} aria-label="Quitter">✕</button>
        <span className="muted">{cat.label} · {mode === 'chrono' ? 'Chrono' : mode === 'survie' ? 'Survie' : 'Solo'}</span>
        <span className="hud">
          {q.total && <span>Question {q.position}/{q.total}</span>}
          {!q.total && <span>Question {q.position}</span>}
          {lives != null && <span aria-label={`${lives} vies`}>{'♥'.repeat(lives)}{'♡'.repeat(Math.max(0, 3 - lives))}</span>}
          {clock != null && <span>⏱ {clock}s</span>}
        </span>
      </header>
      <div className="timer"><i style={{ width: `${fb ? 0 : pct}%` }} /></div>

      <div className="play-body">
        <div className="qcol">
          <h2 className="question">{q.question}</h2>
          {!fb && <div className="secs">{left}s</div>}
          {fb && (
            <div className="explain">
              <div className="verdict">{fb.correct ? `Bravo ! +${fb.gainedXp} XP` : fb.timedOut ? 'Temps écoulé' : 'Pas tout à fait'}</div>
              {fb.explanation}
              {fb.source && <div><a href={fb.source} target="_blank" rel="noopener noreferrer">Source</a></div>}
            </div>
          )}
        </div>
        <div className="ocol">
          <div className="opts">
            {q.options.map((text, i) => {
              let cls = 'opt';
              if (fb) cls += i === fb.correctIndex ? ' good' : i === picked ? ' bad' : ' dim';
              return <button key={i} className={cls} disabled={Boolean(fb) || busy} onClick={() => answer(i)}>{text}</button>;
            })}
          </div>
          {fb && <button className="btn" onClick={next}>{fb.finished ? 'Voir mon résultat' : 'Suivant'}</button>}
        </div>
      </div>
    </div>
  );
}
