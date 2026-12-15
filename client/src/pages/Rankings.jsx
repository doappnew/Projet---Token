import React, { useState } from 'react';
import { Board, State, useApi } from '../components/ui.jsx';

const TABS = [
  { id: 'all', label: 'Global', period: 'all' },
  { id: 'week', label: 'Hebdomadaire', period: 'week' },
  { id: 'friends', label: 'Amis', soon: true },
  { id: 'country', label: 'Pays', soon: true },
];

export default function Rankings({ token }) {
  const [tab, setTab] = useState('all');
  const t = TABS.find((x) => x.id === tab);
  const { data, error, loading, reload } = useApi(t.period ? `/api/game/leaderboard?period=${t.period}` : '/api/game/leaderboard?period=all', token);

  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">MES PERFORMANCES</span><h1>Classements</h1><p>Classement par XP gagnée. Les XP sont plafonnées à 600 par jour pour garder le jeu équitable.</p></div>
      <div className="panel">
        <div className="tab-row" role="tablist">
          {TABS.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'selected' : ''} disabled={x.soon} onClick={() => setTab(x.id)}>
              {x.label}{x.soon && <small> · bientôt</small>}
            </button>
          ))}
        </div>
        <State loading={loading} error={error} onRetry={reload}>
          <Board players={data?.players} empty={tab === 'week' ? 'Personne n’a encore gagné d’XP cette semaine.' : undefined} />
        </State>
      </div>
    </section>
  );
}
