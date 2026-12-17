import ChestShop from '../components/ChestShop.jsx';
import React, { useRef, useState } from 'react';
import { CATEGORY_IDS, CATEGORIES, MODES, countdown } from '../brand.js';
import { Board, Img, State, XpBar, useApi } from '../components/ui.jsx';

export default function Home({ token, progress, go, onPlay, onDaily, scrollToCategories }) {
  const [mode, setMode] = useState('solo');
  const catRef = useRef(null);
  const cats = useApi('/api/game/categories', token);
  const daily = useApi('/api/game/daily', token);
  const board = useApi('/api/game/leaderboard', token);
  const rewards = useApi('/api/game/rewards', token);

  React.useEffect(() => { if (scrollToCategories) catRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [scrollToCategories]);

  const count = (id) => cats.data?.categories.find((c) => c.id === id)?.questions ?? 0;
  const d = daily.data;
  const earned = rewards.data?.badges.filter((b) => b.earned).length ?? 0;
  const total = rewards.data?.badges.length ?? 0;
  const pct = progress ? Math.round((progress.xpInLevel / progress.xpNeeded) * 100) : 0;

  return (
    <>
      <section className="hero-grid">
        <div className="mascot-panel">
          <div className="mascot-glow" />
          <Img name="mascotte-orqivana" alt="Mascotte officielle ORQIVANA" width={416} height={415} />
          <div className="mascot-caption"><span>TON UNIVERS DE JEU</span><b>Apprends. Progresse.<br />Dépasse-toi.</b></div>
        </div>

        <div className="daily-card">
          <div className="daily-copy">
            <span className="eyebrow">✦ TON RENDEZ-VOUS DU JOUR</span>
            <h1>Défi <strong>quotidien</strong></h1>
            <p>Réponds à {d?.questions ?? 10} questions : les mêmes pour tous les joueurs. <b>XP ×{d?.xpMultiplier ?? 2}</b> aujourd’hui.</p>
            <State loading={daily.loading} error={daily.error} onRetry={daily.reload}>
              {d && (
                <>
                  <div className="timer">◷ Se renouvelle dans {countdown(d.resetsInSeconds)}</div>
                  {d.finished ? (
                    <div className="daily-done">Défi terminé · score {d.score}. Reviens demain !</div>
                  ) : d.played ? (
                    <div className="daily-done">Tentative déjà utilisée aujourd’hui. Reviens demain !</div>
                  ) : (
                    <button className="gold-btn" onClick={onDaily}>Jouer maintenant <span aria-hidden="true">➜</span></button>
                  )}
                </>
              )}
            </State>
          </div>
          <Img name="trophee-or" alt="" width={364} height={385} />
        </div>

        <div className="leader-card">
          <div className="section-head"><h3>🏆 Top joueurs</h3><button onClick={() => go('rankings')}>Voir plus ›</button></div>
          <State loading={board.loading} error={board.error} onRetry={board.reload}>
            <Board players={board.data?.players} limit={3} />
          </State>
        </div>
      </section>

      <ChestShop token={token} />

      <section className="section-block" ref={catRef}>
        <div className="section-head">
          <div><span className="eyebrow">EXPLORE TON SAVOIR</span><h2>Choisis ta catégorie</h2></div>
          <span className="muted">Mode : {MODES.find((m) => m.id === mode)?.label}</span>
        </div>
        <State loading={cats.loading} error={cats.error} onRetry={cats.reload}>
          <div className="category-grid">
            {CATEGORY_IDS.map((id) => {
              const c = CATEGORIES[id];
              const n = count(id);
              const ready = n >= 3;
              return (
                <button key={id} className={`category-card ${c.tone}`} disabled={!ready} onClick={() => onPlay(id, mode)}>
                  <Img name={c.img} width={200} height={190} />
                  <b>{c.label}</b>
                  <small>{ready ? c.desc : 'Questions en préparation'}</small>
                  <span className="card-cta">{ready ? <>Jouer <i>➜</i></> : 'Bientôt'}</span>
                  {ready && <em className="count">{n} questions</em>}
                </button>
              );
            })}
          </div>
        </State>
      </section>

      <section className="lower-grid">
        <div className="panel modes-panel">
          <div className="section-head"><h3>🎮 Modes de jeu</h3><small>Choisis ton expérience</small></div>
          <div className="mode-list" role="group" aria-label="Mode de jeu">
            {MODES.map((m) => (
              <button key={m.id} className={`mode-chip ${m.tone} ${mode === m.id ? 'on' : ''}`} disabled={m.soon} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                <b aria-hidden="true">{m.glyph}</b><span>{m.label}</span><small>{m.hint}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="panel progress-panel">
          <div className="section-head"><h3>📊 Ma progression</h3><span className="muted">Niveau {progress?.level ?? 1} · {progress?.rank ?? 'Débutant'}</span></div>
          <div className="progress-row">
            <div className="grow"><XpBar p={progress} label={false} /></div>
            <b>{pct}%</b>
            <Img name="badge-expert" alt="" width={65} height={65} />
          </div>
          <small>Vers le niveau {(progress?.level ?? 1) + 1} : encore <b>{progress ? progress.xpNeeded - progress.xpInLevel : '…'} XP</b></small>
        </div>

        <div className="panel reward-panel">
          <div>
            <h3>🎁 Mes récompenses</h3>
            <p>{rewards.data ? `${earned} / ${total} récompenses débloquées.` : 'Tes trophées et badges.'}</p>
            <button className="gold-btn small" onClick={() => go('rewards')}>Voir mes récompenses</button>
          </div>
          <Img name="trophee-or" alt="" width={95} height={95} />
        </div>
      </section>
    </>
  );
}
