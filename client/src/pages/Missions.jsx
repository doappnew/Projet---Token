import React from 'react';
import { countdownLang, MISSION_EN } from '../brand.js';
import { useLang } from '../i18n.js';
import { State, useApi } from '../components/ui.jsx';

export default function Missions({ token }) {
  const { tr, lang } = useLang();
  const { data, error, loading, reload } = useApi('/api/game/missions', token);
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">{tr('OBJECTIFS DU JOUR', 'TODAY’S GOALS')}</span><h1>{tr('Mes missions', 'My missions')}</h1><p>{tr('Ta progression est calculée à partir de tes parties du jour. Pas de récompense automatique pour l’instant : c’est un guide pour t’entraîner.', 'Your progress is computed from today’s games. There is no automatic reward for now: it is a guide to help you practice.')}</p></div>
      <State loading={loading} error={error} onRetry={reload}>
        {data && <p className="muted-text">{tr('Nouvelles missions dans', 'New missions in')} {countdownLang(data.resetsInSeconds, lang)}.</p>}
        <div className="mission-list">
          {data?.missions.map((m) => (
            <div className={`panel mission-row ${m.done ? 'done' : ''}`} key={m.id}>
              <span aria-hidden="true">{m.done ? '✓' : '✦'}</span>
              <div>
                <b>{lang === 'en' && MISSION_EN[m.id] ? MISSION_EN[m.id] : m.title}</b>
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
