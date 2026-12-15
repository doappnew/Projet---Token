import React from 'react';
import { countdown } from '../brand.js';
import { State, useApi } from '../components/ui.jsx';

export default function Missions({ token }) {
  const { data, error, loading, reload } = useApi('/api/game/missions', token);
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">OBJECTIFS DU JOUR</span><h1>Mes missions</h1><p>Ta progression est calculée à partir de tes parties du jour. Pas de récompense automatique pour l’instant : c’est un guide pour t’entraîner.</p></div>
      <State loading={loading} error={error} onRetry={reload}>
        {data && <p className="muted-text">Nouvelles missions dans {countdown(data.resetsInSeconds)}.</p>}
        <div className="mission-list">
          {data?.missions.map((m) => (
            <div className={`panel mission-row ${m.done ? 'done' : ''}`} key={m.id}>
              <span aria-hidden="true">{m.done ? '✓' : '✦'}</span>
              <div>
                <b>{m.title}</b>
                <div className="progress-track"><i style={{ width: `${(m.value / m.target) * 100}%` }} /></div>
              </div>
              <strong>{m.value}/{m.target}</strong>
            </div>
          ))}
        </div>
      </State>
    </section>
  );
}
