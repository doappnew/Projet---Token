import React from 'react';
import { Img, State, useApi } from '../components/ui.jsx';
import { useLang } from '../i18n.js';
import { BADGE_EN } from '../brand.js';

export default function Rewards({ token }) {
  const { tr, lang } = useLang();
  const { data, error, loading, reload } = useApi('/api/game/rewards', token);
  const earned = data?.badges.filter((b) => b.earned).length ?? 0;
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">{tr('COLLECTION', 'COLLECTION')}</span><h1>{tr('Mes récompenses', 'My rewards')}</h1><p>{tr('Chaque récompense se débloque en jouant. Elles n’ont aucune valeur financière.', 'Each reward is unlocked by playing. They have no financial value.')}</p></div>
      <State loading={loading} error={error} onRetry={reload}>
        <p className="muted-text">{earned} / {data?.badges.length} {tr('débloquées', 'unlocked')}</p>
        <div className="collection-grid">
          {data?.badges.map((b) => (
            <div key={b.id} className={`panel collection-item ${b.earned ? 'earned' : 'locked'}`}>
              <Img name={b.image} width={72} height={72} />
              <b>{lang === 'en' && BADGE_EN[b.id] ? BADGE_EN[b.id][0] : b.title}</b>
              <small>{lang === 'en' && BADGE_EN[b.id] ? BADGE_EN[b.id][1] : b.description}</small>
              <em>{b.earned ? tr('✓ Débloquée', '✓ Unlocked') : tr('À débloquer', 'Locked')}</em>
            </div>
          ))}
        </div>
      </State>
    </section>
  );
}
