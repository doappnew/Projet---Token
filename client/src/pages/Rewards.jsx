import React from 'react';
import { Img, State, useApi } from '../components/ui.jsx';

export default function Rewards({ token }) {
  const { data, error, loading, reload } = useApi('/api/game/rewards', token);
  const earned = data?.badges.filter((b) => b.earned).length ?? 0;
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">COLLECTION</span><h1>Mes récompenses</h1><p>Chaque récompense se débloque en jouant. Elles n’ont aucune valeur financière.</p></div>
      <State loading={loading} error={error} onRetry={reload}>
        <p className="muted-text">{earned} / {data?.badges.length} débloquées</p>
        <div className="collection-grid">
          {data?.badges.map((b) => (
            <div key={b.id} className={`panel collection-item ${b.earned ? 'earned' : 'locked'}`}>
              <Img name={b.image} width={72} height={72} />
              <b>{b.title}</b>
              <small>{b.description}</small>
              <em>{b.earned ? '✓ Débloquée' : 'À débloquer'}</em>
            </div>
          ))}
        </div>
      </State>
    </section>
  );
}
