import React, { useEffect, useState } from 'react';
import { challengesFor, secondsToReset } from '../../../shared/challenges.js';
import { useLang } from '../i18n.js';

const fmt = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`;

// Espace « Défis du jour » de l'accueil : une carte par défi, avec le temps restant.
export default function DailyChallenges({ onChoose, only }) {
  const { tr } = useLang();
  const en = (c) => {
    const lv = c.target;
    return ({
      'quiz-seuil': ['Quiz daily challenge', 'At least 8 right answers out of 10', '⚡ Game fuel (QIVA) + 🏅 badge'],
      'quiz-debutant': ['Beginner challenge', '10 easy questions to get started', '🏅 XP ×2'],
      'quiz-intermediaire': ['Intermediate challenge', '10 medium-level questions', '🏅 XP ×2'],
      'quiz-avance': ['Advanced challenge', '10 hard questions', '🏅 XP ×2'],
      'quiz-expert': ['Expert challenge', 'The toughest questions', '🏅 XP ×2'],
      'aqua-seuil': ['Today’s hunt', `Catch ${lv} fish in one game`, '⚡ Game fuel (QIVA) + 🏅 badge'],
      'moto-seuil': ['Today’s race', `Finish level ${lv} with at least 1 life`, '⚡ Game fuel (QIVA)'],
      'moto-classement': ['Champions’ race', 'Best time of the day, same course for everyone', '⚡ Game fuel (QIVA) for the Top 10'],
    })[c.id] || [c.title, c.goal, c.reward];
  };
  const [left, setLeft] = useState(secondsToReset());
  const [list, setList] = useState(() => challengesFor());
  useEffect(() => {
    const t = setInterval(() => { const s = secondsToReset(); setLeft(s); if (s > 86390) setList(challengesFor()); }, 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <section className="dc" aria-label={tr('Défis du jour', 'Daily challenges')}>
      <div className="dc-head">
        <h2><span aria-hidden="true">🔥</span> {tr('Défis du jour', 'Daily challenges')}</h2>
        <span className="dc-timer" aria-label={`${tr('Temps restant', 'Time left')} : ${fmt(left)}`}>⏳ {fmt(left)}</span>
      </div>
      <div className="dcm-viewport">
        <div className="dcm-track" style={{ '--n': list.filter((c) => !only || c.game === only).length }}>
        {[0, 1].map((copy) => (
          <div className="dcm-set" key={copy} aria-hidden={copy ? 'true' : undefined}>
            {list.filter((c) => !only || c.game === only).map((c) => (
              <article key={c.id} className={`dcm dcb-${c.id}${c.live ? ' live' : ' soon'}`}>
                <span className="dcb-glow" aria-hidden="true" />
                <span className="dcb-stripes" aria-hidden="true" />
                <div className="dcm-medal" aria-hidden="true">{c.icon}</div>
                <div className="dcm-main">
                  <span className="dcm-tag">{c.id === 'quiz-seuil' ? tr('★ DÉFI DU JOUR', '★ DAILY CHALLENGE') : tr('NIVEAU', 'LEVEL')}</span>
                  <h3>{tr(c.title, en(c)[0])}</h3>
                  <p>{tr(c.goal, en(c)[1])}</p>
                </div>
                {c.live
                  ? <button className="dcm-go" tabIndex={copy ? -1 : 0} onClick={() => onChoose(c.game, c.id)} aria-label={tr('Relever le défi', 'Take the challenge')}>▶</button>
                  : <span className="dcm-soon">{tr('Bientôt', 'Soon')}</span>}
              </article>
            ))}
          </div>
        ))}
        </div>
      </div>
      <small className="dc-note">{tr('Pas de jeu d’argent : les défis du jour donnent de l’essence de jeu (QIVA), jamais d’argent. Points et badges sont virtuels.', 'No gambling: the daily challenges give game fuel (QIVA), never money. Points and badges are virtual.')}</small>
    </section>
  );
}
