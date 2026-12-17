import React, { useEffect, useState } from 'react';
import { challengesFor, secondsToReset } from '../../../shared/challenges.js';

const fmt = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`;

// Espace « Défis du jour » de l'accueil : une carte par défi, avec le temps restant.
export default function DailyChallenges({ onChoose, only }) {
  const [left, setLeft] = useState(secondsToReset());
  const [list, setList] = useState(() => challengesFor());
  useEffect(() => {
    const t = setInterval(() => { const s = secondsToReset(); setLeft(s); if (s > 86390) setList(challengesFor()); }, 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <section className="dc" aria-label="Défis du jour">
      <div className="dc-head">
        <h2><span aria-hidden="true">🔥</span> Défis du jour</h2>
        <span className="dc-timer" aria-label={`Temps restant : ${fmt(left)}`}>⏳ {fmt(left)}</span>
      </div>
      <div className="dc-row">
        {list.filter((c) => !only || c.game === only).map((c) => (
          <article key={c.id} className={`dc-card ${c.kind}${c.live ? ' live' : ''}`}>
            <span className="dc-shine" aria-hidden="true" />
            <div className="dc-top">
              <span className="dc-ic" aria-hidden="true">{c.icon}</span>
              <em>{c.kind === 'seuil' ? 'Objectif' : 'Classement'}</em>
            </div>
            <h3>{c.title}</h3>
            <p>{c.goal}</p>
            <div className="dc-rew">{c.reward}</div>
            {c.live
              ? <button className="gold-btn dc-btn" onClick={() => onChoose(c.game, c.id)}>Relever le défi ▶</button>
              : <button className="ghost-btn dc-btn" disabled>Bientôt jouable</button>}
          </article>
        ))}
      </div>
      <small className="dc-note">Pièces, points et badges sont virtuels, sans valeur monétaire.</small>
    </section>
  );
}
