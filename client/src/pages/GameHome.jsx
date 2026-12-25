import React from 'react';
import { GAMES } from '../games.js';
import DailyChallenges from '../components/DailyChallenges.jsx';
import ChestShop from '../components/ChestShop.jsx';
import DailyBoard from '../components/DailyBoard.jsx';
import { useLang } from '../i18n.js';

// Accueil d'un jeu (Aqua Hunt, Moto Rush) : même organisation que l'espace Quiz, avec ses propres défis.
export default function GameHome({ game, token, onPlay, onDaily, view = 'home' }) {
  const { lang, tr } = useLang();
  const g = GAMES.find((x) => x.id === game);
  const G = (k) => (lang === 'en' && g.en?.[k]) || g[k];
  return (
    <div className="gh">
      {view === 'home' && (
        <section className="panel gh-hero">
          <small>✦ {tr('ESPACE', 'SPACE')} {g.title.replace('ORQIVANA ', '').toUpperCase()}</small>
          <h1>{G('tagline')}</h1>
          <p>{G('text')}</p>
          <button className="gold-btn" onClick={onPlay}>{tr('Jouer maintenant →', 'Play now →')}</button>
        </section>
      )}
      <DailyChallenges only={game} onChoose={(id, ch) => onDaily(ch)} />
      {view === 'home' && <ChestShop token={token} />}
      {game === 'moto' && token && <section className="panel gh-board"><DailyBoard token={token} /></section>}
    </div>
  );
}
