import React from 'react';
import { GAMES } from '../games.js';
import DailyChallenges from '../components/DailyChallenges.jsx';
import ChestShop from '../components/ChestShop.jsx';
import DailyBoard from '../components/DailyBoard.jsx';

// Accueil d'un jeu (Aqua Hunt, Moto Rush) : même organisation que l'espace Quiz, avec ses propres défis.
export default function GameHome({ game, token, onPlay, onDaily, view = 'home' }) {
  const g = GAMES.find((x) => x.id === game);
  return (
    <div className="gh">
      {view === 'home' && (
        <section className="panel gh-hero">
          <small>✦ ESPACE {g.title.replace('ORQIVANA ', '').toUpperCase()}</small>
          <h1>{g.tagline}</h1>
          <p>{g.text}</p>
          <button className="gold-btn" onClick={onPlay}>Jouer maintenant →</button>
        </section>
      )}
      <DailyChallenges only={game} onChoose={(id, ch) => onDaily(ch)} />
      {view === 'home' && <ChestShop token={token} />}
      {game === 'moto' && token && <section className="panel gh-board"><DailyBoard token={token} /></section>}
    </div>
  );
}
