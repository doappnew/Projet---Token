import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { CATEGORIES } from '../brand.js';
import { ProgressCard } from './Hub.jsx';

function useCountUp(target, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !target) { setV(target); return; }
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

function Result({ result, color, onHome, onReplay }) {
  const xp = useCountUp(result.xpEarned);
  return (
    <div className="app result" style={{ '--c': color }}>
      <h2 style={{ marginTop: 30 }}>Partie terminée</h2>
      <p className="muted">{result.correct} bonne{result.correct > 1 ? 's' : ''} réponse{result.correct > 1 ? 's' : ''} sur {result.total}</p>
      <div className="big">+{xp} XP</div>
      {result.xpCapped && <p className="muted">Limite quotidienne d’XP atteinte : repose-toi, reviens demain !</p>}
      <div className="stats">
        <div><b>{result.score}</b>score</div>
        <div><b>{Math.round((result.correct / result.total) * 100)} %</b>réussite</div>
      </div>
      <ProgressCard p={result.progress} />
      <button className="btn" onClick={onReplay}>Rejouer</button>
      <button className="btn ghost" onClick={onHome}>Accueil</button>
    </div>
  );
}

export default function Game({ token, category, onExit, onFinished }) {
  const cat = CATEGORIES[category];
  const [game, setGame] = useState(null);   // { gameId, total }
  const [q, setQ] = useState(null);         // question affichée
  const [fb, setFb] = useState(null);       // retour après réponse
  const [picked, setPicked] = useState(-1);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const nextRef = useRef(null);
  const timeoutRef = useRef(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    setGame(null); setQ(null); setFb(null); setPicked(-1); setResult(null); setError('');
    api('/api/game/start', { method: 'POST', token, body: { category } })
      .then((d) => { if (alive) { setGame({ gameId: d.gameId, total: d.total }); setQ(d.question); } })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [category, token, run]);

  async function answer(choice) {
    if (!game || !q || fb || busy) return;
    clearTimeout(timeoutRef.current);
    setBusy(true); setPicked(choice);
    try {
      const d = await api(`/api/game/${game.gameId}/answer`, { method: 'POST', token, body: { position: q.position, choice } });
      setFb(d);
      nextRef.current = d.finished ? null : d.next;
      if (d.finished) { nextRef.current = null; setResult(d.result); }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  // Temps écoulé : affichage seulement. Le serveur juge avec sa propre horloge.
  useEffect(() => {
    if (!q || fb) return undefined;
    timeoutRef.current = setTimeout(() => answer(-1), q.seconds * 1000);
    return () => clearTimeout(timeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fb]);

  function next() {
    if (fb?.finished) { onFinished?.(result); setFb('result'); return; }
    setQ(nextRef.current); setFb(null); setPicked(-1);
  }

  if (error) {
    return (
      <div className="app"><p className="err">{error}</p><button className="btn ghost" onClick={onExit}>Retour</button></div>
    );
  }
  if (fb === 'result' && result) {
    return <Result result={result} color={cat.color} onHome={onExit} onReplay={() => setRun((n) => n + 1)} />;
  }
  if (!q) return <div className="app"><p className="muted" style={{ textAlign: 'center', marginTop: 60 }}>Préparation de la partie…</p></div>;

  return (
    <div className="app" style={{ '--c': cat.color }}>
      <div className="q-top">
        <button className="btn ghost" style={{ width: 'auto', margin: 0, padding: '6px 12px', fontSize: 14 }} onClick={onExit}>✕</button>
        <span>{cat.label} · Question {q.position}/{q.total}</span>
      </div>
      {!fb && <div className="timer" key={q.position}><i style={{ animationDuration: `${q.seconds}s` }} /></div>}
      <h2 className="question">{q.question}</h2>
      {q.options.map((text, i) => {
        let cls = 'opt';
        if (fb) {
          if (i === fb.correctIndex) cls += ' good';
          else if (i === picked) cls += ' bad';
          else cls += ' dim';
        }
        return <button key={i} className={cls} disabled={Boolean(fb) || busy} onClick={() => answer(i)}>{text}</button>;
      })}
      {fb && (
        <>
          <div className="explain">
            <div className="verdict">{fb.correct ? `Bravo ! +${fb.gainedXp} XP` : fb.timedOut ? 'Temps écoulé' : 'Pas tout à fait'}</div>
            {fb.explanation}
            {fb.source && <div><a href={fb.source} target="_blank" rel="noopener noreferrer">Source</a></div>}
          </div>
          <button className="btn" onClick={next}>{fb.finished ? 'Voir mon résultat' : 'Question suivante'}</button>
        </>
      )}
    </div>
  );
}
