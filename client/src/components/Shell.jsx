import React from 'react';
import { Img, Logo, XpBar } from './ui.jsx';

const NAV = [
  ['games', '▦', 'Changer de jeu'], ['home', '⌂', 'Accueil'], ['rankings', '▤', 'Classements'], ['rewards', '♜', 'Récompenses'],
  ['missions', '⚑', 'Missions'], ['friends', '♧', 'Amis'], ['wallet', '✦', 'Portefeuille'], ['help', '?', 'Aide'],
];
const BOTTOM = [
  ['home', '⌂', 'Accueil'], ['missions', '⚑', 'Missions'], ['play', '♛', 'Jouer'],
  ['rewards', '♜', 'Récompenses'], ['profile', '♙', 'Profil'], ['settings', '▦', 'Plus'],
];

export default function Shell({ page, go, player, progress, children }) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Logo onClick={() => go('home')} />
        <button className="player-mini" onClick={() => go('profile')} aria-label="Mon profil">
          <Img name="mascotte-orqivana" alt="" width={56} height={56} />
          <span>
            <b>{player.username}</b>
            <small>Niveau {progress?.level ?? 1} · {progress?.rank ?? 'Débutant'}</small>
            <XpBar p={progress} label={false} />
          </span>
        </button>
        <div className="top-stat"><b>★ {(progress?.xp ?? 0).toLocaleString('fr-FR')}</b><small>XP</small></div>
        <div className="top-stat"><b>◔ {progress?.xpToday ?? 0}/{progress?.dailyCap ?? 600}</b><small>XP aujourd’hui</small></div>
        <button className="round" onClick={() => go('settings')} aria-label="Paramètres">⚙</button>
      </header>

      <aside className="sidebar">
        <nav className="side-links" aria-label="Navigation principale">
          {NAV.map(([id, ico, label]) => (
            <button key={id} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
              <span aria-hidden="true">{ico}</span>{label}
            </button>
          ))}
        </nav>
        <div className="side-note"><span aria-hidden="true">✦</span><b>Prêt à relever<br />un nouveau défi ?</b><small>Chaque question est une occasion d’apprendre.</small></div>
      </aside>

      <main className="main-content">{children}</main>

      <nav className="bottom-nav" aria-label="Navigation mobile">
        {BOTTOM.map(([id, ico, label]) => (
          <button key={id} className={`${page === id ? 'active' : ''} ${id === 'play' ? 'play-btn' : ''}`} onClick={() => go(id)}>
            <b aria-hidden="true">{ico}</b><span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
