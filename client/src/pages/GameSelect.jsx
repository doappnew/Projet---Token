import React from 'react';
import { GAMES } from '../games.js';
import { Img, Logo } from '../components/ui.jsx';

// Première page après la connexion : le joueur choisit son jeu.
export default function GameSelect({ player, onChoose, onLogout }) {
  return (
    <div className="gs-page">
      <span className="gs-orb a" aria-hidden="true" /><span className="gs-orb b" aria-hidden="true" />
      <header className="gs-top">
        <Logo />
        <div className="gs-user"><span>{player.username}</span><button className="ghost-btn" onClick={onLogout}>Déconnexion</button></div>
      </header>
      <main className="gs-main">
        <p className="eyebrow">BIENVENUE, {String(player.username).toUpperCase()}</p>
        <h1>Choisis ton jeu</h1>
        <p className="gs-lead">Joue, gagne des pièces et progresse dans chaque univers.</p>
        <div className="gs-grid">
          {GAMES.map((g) => (
            <button
              key={g.id}
              className={`gs-card gs-${g.id} ${g.available ? '' : 'locked'}`}
              disabled={!g.available}
              onClick={() => g.available && onChoose(g.id)}
              aria-label={g.available ? `Jouer à ${g.title}` : `${g.title}, bientôt disponible`}
            >
              <div className="gs-art" aria-hidden="true">
                {g.image ? <Img name={g.image} alt="" width={160} height={160} /> : <span>{g.icon}</span>}
              </div>
              <div className="gs-body">
                <small>{g.tagline}</small>
                <h2>{g.title}</h2>
                <p>{g.text}</p>
                {g.available ? <b className="gs-play">Jouer ▶</b> : <em className="soon-tag">Bientôt disponible</em>}
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
