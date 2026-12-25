import ChestShop from '../components/ChestShop.jsx';
import React, { useRef, useState } from 'react';
import { CATEGORY_IDS, CATEGORIES, MODES, catLabel, catDesc, modeLabel, modeHint, countdownLang, rankLabel } from '../brand.js';
import { useLang } from '../i18n.js';
import { Board, Img, State, XpBar, useApi } from '../components/ui.jsx';

export default function Home({ token, progress, go, onPlay, onDaily, scrollToCategories, scrollToShop }) {
  const { tr, lang } = useLang();
  const [mode, setMode] = useState('solo');
  const catRef = useRef(null);
  const cats = useApi('/api/game/categories', token);
  const daily = useApi('/api/game/daily', token);
  const lvls = useApi('/api/game/daily/levels', token);
  const board = useApi('/api/game/leaderboard', token);
  const rewards = useApi('/api/game/rewards', token);

  // La page se charge par morceaux : on revise la position plusieurs fois, jusqu'à ce que les coffres soient en haut de l'écran.
  const goShop = React.useCallback(() => {
    let stop = false; const halt = () => { stop = true; };
    window.addEventListener('touchstart', halt, { once: true });
    [60, 350, 800, 1500, 2600].forEach((ms) => setTimeout(() => { if (!stop) document.getElementById('qiva-shop')?.scrollIntoView({ block: 'start' }); }, ms));
  }, []);
  React.useEffect(() => { if (scrollToShop) goShop(); }, [scrollToShop, goShop]);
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
          <Img name="mascotte-orqivana" alt={tr('Mascotte officielle ORQIVANA', 'Official ORQIVANA mascot')} width={416} height={415} />
          <div className="mascot-caption"><span>{tr('TON UNIVERS DE JEU', 'YOUR GAME UNIVERSE')}</span><b>{tr(<>Apprends. Progresse.<br />Dépasse-toi.</>, <>Learn. Progress.<br />Beat yourself.</>)}</b></div>
        </div>

        <div className="daily-card">
          <div className="daily-copy">
            <span className="eyebrow">✦ {tr('TON RENDEZ-VOUS DU JOUR', 'YOUR DAILY DATE')}</span>
            <h1>{tr(<>Défi <strong>quotidien</strong></>, <>Daily <strong>challenge</strong></>)}</h1>
            <p>{tr(`Réponds à ${d?.questions ?? 10} questions : les mêmes pour tous les joueurs.`, `Answer ${d?.questions ?? 10} questions: the same for every player.`)} <b>XP ×{d?.xpMultiplier ?? 2}</b> {tr('aujourd’hui', 'today')}.</p>
            <State loading={daily.loading} error={daily.error} onRetry={daily.reload}>
              {d && (
                <>
                  <div className="timer">◷ {tr('Se renouvelle dans', 'Renews in')} {countdownLang(d.resetsInSeconds, lang)}</div>
                  {d.finished ? (
                    <div className="daily-done">{tr('Défi terminé · score', 'Challenge finished · score')} {d.score}. {tr('Reviens demain pour le nouveau défi gratuit.', 'Come back tomorrow for the new free challenge.')}</div>
                  ) : d.played ? (
                    <div className="daily-done">{tr('Tu as déjà utilisé ton défi gratuit aujourd’hui. Il se renouvelle chaque jour.', 'You already used today’s free challenge. It renews every day.')}</div>
                  ) : (
                    <button className="gold-btn" onClick={onDaily}>{tr('Jouer gratuitement', 'Play for free')} <span aria-hidden="true">➜</span></button>
                  )}
                </>
              )}
            </State>
          </div>
          <Img name="trophee-or" alt="" width={364} height={385} />
        </div>

        <div className="daily-rule" role="note">
          <span>🎁 {tr('Chaque défi gratuit se joue une seule fois par jour et se renouvelle chaque jour. Pour continuer à jouer maintenant, recharge du QIVA avec Pi.', 'Each free challenge can be played once a day and renews every day. To keep playing now, top up QIVA with Pi.')}</span>
          <button className="gold-btn" onClick={goShop}>⚡ {tr('Recharger avec Pi', 'Top up with Pi')}</button>
        </div>

        <div className="dlv" aria-label={tr('Défis du jour par niveau', 'Daily challenges by level')}>
          <h3>🎯 {tr('Défis du jour par niveau', 'Daily challenges by level')}</h3>
          <div className="dlv-row">
            {[['debutant', '🌱', 'Débutant', 'Beginner'], ['intermediaire', '🔥', 'Intermédiaire', 'Intermediate'], ['avance', '⚔️', 'Avancé', 'Advanced'], ['expert', '👑', 'Expert', 'Expert']].map(([id, ic, fr, en]) => {
              const s = lvls.data?.levels?.[id];
              const done = s?.played;
              const off = s && !s.available;
              return (
                <button key={id} className={`dlv-card${done ? ' done' : ''}${off ? ' off' : ''}`} disabled={!s || done || off} onClick={() => onDaily(id)}>
                  <span aria-hidden="true">{ic}</span><b>{tr(fr, en)}</b>
                  <small>{done ? (s.finished ? `${tr('Score', 'Score')} ${s.score}` : tr('Commencé', 'Started')) : off ? tr('Bientôt', 'Soon') : tr('10 questions · gratuit', '10 questions · free')}</small>
                </button>
              );
            })}
          </div>
        </div>

        <div className="leader-card">
          <div className="section-head"><h3>🏆 {tr('Top joueurs', 'Top players')}</h3><button onClick={() => go('rankings')}>{tr('Voir plus ›', 'See more ›')}</button></div>
          <State loading={board.loading} error={board.error} onRetry={board.reload}>
            <Board players={board.data?.players} limit={3} />
          </State>
        </div>
      </section>


      <section className="section-block" ref={catRef}>
        <div className="section-head">
          <div><span className="eyebrow">{tr('EXPLORE TON SAVOIR', 'EXPLORE YOUR KNOWLEDGE')}</span><h2>{tr('Choisis ta catégorie', 'Pick your category')}</h2></div>
          <span className="muted">{tr('Mode', 'Mode')} : {modeLabel(mode, lang)}</span>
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
                  <b>{catLabel(id, lang)}</b>
                  <small>{ready ? catDesc(id, lang) : tr('Questions en préparation', 'Questions in preparation')}</small>
                  <span className="card-cta">{ready ? <>{tr('Jouer', 'Play')} <i>➜</i></> : tr('Bientôt', 'Soon')}</span>
                  {ready && <em className="count">{n} {tr('questions', 'questions')}</em>}
                </button>
              );
            })}
          </div>
        </State>
      </section>

      <ChestShop token={token} />

      <section className="lower-grid">
        <div className="panel modes-panel">
          <div className="section-head"><h3>🎮 {tr('Modes de jeu', 'Game modes')}</h3><small>{tr('Choisis ton expérience', 'Choose your experience')}</small></div>
          <div className="mode-list" role="group" aria-label={tr('Mode de jeu', 'Game mode')}>
            {MODES.map((m) => (
              <button key={m.id} className={`mode-chip ${m.tone} ${mode === m.id ? 'on' : ''}`} disabled={m.soon} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                <b aria-hidden="true">{m.glyph}</b><span>{modeLabel(m.id, lang)}</span><small>{modeHint(m, lang)}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="panel progress-panel">
          <div className="section-head"><h3>📊 {tr('Ma progression', 'My progress')}</h3><span className="muted">{tr('Niveau', 'Level')} {progress?.level ?? 1} · {rankLabel(progress?.rank ?? 'Débutant', lang)}</span></div>
          <div className="progress-row">
            <div className="grow"><XpBar p={progress} label={false} /></div>
            <b>{pct}%</b>
            <Img name="badge-expert" alt="" width={65} height={65} />
          </div>
          <small>{tr('Vers le niveau', 'Towards level')} {(progress?.level ?? 1) + 1} : {tr('encore', 'still')} <b>{progress ? progress.xpNeeded - progress.xpInLevel : '…'} XP</b></small>
        </div>

        <div className="panel reward-panel">
          <div>
            <h3>🎁 {tr('Mes récompenses', 'My rewards')}</h3>
            <p>{rewards.data ? `${earned} / ${total} ${tr('récompenses débloquées.', 'rewards unlocked.')}` : tr('Tes trophées et badges.', 'Your trophies and badges.')}</p>
            <button className="gold-btn small" onClick={() => go('rewards')}>{tr('Voir mes récompenses', 'See my rewards')}</button>
          </div>
          <Img name="trophee-or" alt="" width={95} height={95} />
        </div>
      </section>
    </>
  );
}
