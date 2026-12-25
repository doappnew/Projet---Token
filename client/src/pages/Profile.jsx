import React from 'react';
import { catLabel, modeLabel, rankLabel } from '../brand.js';
import { useLang } from '../i18n.js';
import { Img, State, XpBar, useApi } from '../components/ui.jsx';

export default function Profile({ token, player, progress, onLogout }) {
  const { tr, lang, loc } = useLang();
  const stats = useApi('/api/game/stats', token);
  const s = stats.data;
  return (
    <section className="content-page">
      <div className="panel profile-head">
        <Img name="mascotte-orqivana" alt="" width={110} height={110} />
        <div className="grow">
          <h1>{player.username}</h1>
          <p className="muted-text">{tr('Niveau', 'Level')} {progress?.level ?? 1} · {rankLabel(progress?.rank ?? 'Débutant', lang)} · {(progress?.xp ?? 0).toLocaleString(loc)} XP</p>
          <XpBar p={progress} />
        </div>
      </div>


      <State loading={stats.loading} error={stats.error} onRetry={stats.reload}>
        <div className="stat-grid">
          <div className="panel stat"><b>{s?.games ?? 0}</b><small>{tr('parties terminées', 'games finished')}</small></div>
          <div className="panel stat"><b>{s?.answered ?? 0}</b><small>{tr('questions répondues', 'questions answered')}</small></div>
          <div className="panel stat"><b>{s?.accuracy == null ? '—' : `${s.accuracy} %`}</b><small>{tr('de réussite', 'success rate')}</small></div>
          <div className="panel stat"><b>{s?.bestScore ?? 0}</b><small>{tr('meilleur score', 'best score')}</small></div>
        </div>

        <div className="panel">
          <h3>{tr('Réussite par catégorie', 'Success by category')}</h3>
          {s?.categories.length ? s.categories.map((c) => {
            const pct = Math.round((c.correct / c.answered) * 100);
            return (
              <div className="cat-stat" key={c.category}>
                <span>{catLabel(c.category, lang)}</span>
                <div className="progress-track"><i style={{ width: `${pct}%` }} /></div>
                <strong>{pct} % <small>({c.correct}/{c.answered})</small></strong>
              </div>
            );
          }) : <p className="muted-text">{tr('Joue une première partie pour voir tes statistiques.', 'Play a first game to see your statistics.')}</p>}
        </div>

        <div className="panel">
          <h3>{tr('Dernières parties', 'Latest games')}</h3>
          {s?.recent.length ? (
            <ul className="history">
              {s.recent.map((g) => (
                <li key={g.id}>
                  <span>{modeLabel(g.mode, lang)}<small>{g.category ? catLabel(g.category, lang) : tr('Toutes catégories', 'All categories')}</small></span>
                  <span>{g.correct} {tr('bonnes réponses', 'right answers')} · {tr('score', 'score')} {g.score}</span>
                  <strong>+{g.xp} XP</strong>
                </li>
              ))}
            </ul>
          ) : <p className="muted-text">{tr('Aucune partie terminée pour l’instant.', 'No finished game yet.')}</p>}
        </div>
      </State>
      {onLogout && <button className="ghost-btn wide" onClick={onLogout}>{tr('Se déconnecter', 'Sign out')}</button>}
    </section>
  );
}
