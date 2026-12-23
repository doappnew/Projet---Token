import React from 'react';
import { CATEGORIES, MODE_LABEL } from '../brand.js';
import { Img, State, XpBar, useApi } from '../components/ui.jsx';
import TestReceive from '../components/TestReceive.jsx';   // TESTNET uniquement : à retirer de la version Mainnet

export default function Profile({ token, player, progress }) {
  const stats = useApi('/api/game/stats', token);
  const s = stats.data;
  return (
    <section className="content-page">
      <div className="panel profile-head">
        <Img name="mascotte-orqivana" alt="" width={110} height={110} />
        <div className="grow">
          <h1>{player.username}</h1>
          <p className="muted-text">Niveau {progress?.level ?? 1} · {progress?.rank ?? 'Débutant'} · {(progress?.xp ?? 0).toLocaleString('fr-FR')} XP</p>
          <XpBar p={progress} />
        </div>
      </div>

      <TestReceive token={token} />

      <State loading={stats.loading} error={stats.error} onRetry={stats.reload}>
        <div className="stat-grid">
          <div className="panel stat"><b>{s?.games ?? 0}</b><small>parties terminées</small></div>
          <div className="panel stat"><b>{s?.answered ?? 0}</b><small>questions répondues</small></div>
          <div className="panel stat"><b>{s?.accuracy == null ? '—' : `${s.accuracy} %`}</b><small>de réussite</small></div>
          <div className="panel stat"><b>{s?.bestScore ?? 0}</b><small>meilleur score</small></div>
        </div>

        <div className="panel">
          <h3>Réussite par catégorie</h3>
          {s?.categories.length ? s.categories.map((c) => {
            const pct = Math.round((c.correct / c.answered) * 100);
            return (
              <div className="cat-stat" key={c.category}>
                <span>{CATEGORIES[c.category]?.label ?? c.category}</span>
                <div className="progress-track"><i style={{ width: `${pct}%` }} /></div>
                <strong>{pct} % <small>({c.correct}/{c.answered})</small></strong>
              </div>
            );
          }) : <p className="muted-text">Joue une première partie pour voir tes statistiques.</p>}
        </div>

        <div className="panel">
          <h3>Dernières parties</h3>
          {s?.recent.length ? (
            <ul className="history">
              {s.recent.map((g) => (
                <li key={g.id}>
                  <span>{MODE_LABEL[g.mode] ?? g.mode}<small>{CATEGORIES[g.category]?.label ?? 'Toutes catégories'}</small></span>
                  <span>{g.correct} bonnes réponses · score {g.score}</span>
                  <strong>+{g.xp} XP</strong>
                </li>
              ))}
            </ul>
          ) : <p className="muted-text">Aucune partie terminée pour l’instant.</p>}
        </div>
      </State>
    </section>
  );
}
