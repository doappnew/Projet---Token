import React from 'react';
import { Img, Logo, XpBar, LangToggle } from './ui.jsx';
import { useLang } from '../i18n.js';
import { rankLabel } from '../brand.js';

const EN = { 'Changer de jeu': 'Switch game', Accueil: 'Home', Classements: 'Rankings', Récompenses: 'Rewards', Missions: 'Missions', Amis: 'Friends', Portefeuille: 'Wallet', Aide: 'Help', Jouer: 'Play', Profil: 'Profile', Plus: 'More' };
const NAV = [
  ['games', '▦', 'Changer de jeu'], ['home', '⌂', 'Accueil'], ['rankings', '▤', 'Classements'], ['rewards', '♜', 'Récompenses'],
  ['missions', '⚑', 'Missions'], ['friends', '♧', 'Amis'], ['wallet', '✦', 'Portefeuille'], ['help', '?', 'Aide'],
];
const BOTTOM = [
  ['home', '⌂', 'Accueil'], ['missions', '⚑', 'Missions'], ['play', '♛', 'Jouer'],
  ['rewards', '♜', 'Récompenses'], ['profile', '♙', 'Profil'], ['settings', '▦', 'Plus'],
];

export default function Shell({ page, go, player, progress, children }) {
  const { lang, tr } = useLang();
  const L = (x) => (lang === 'en' ? EN[x] || x : x);
  return (
    <div className="app-shell">
      <header className="topbar">
        <Logo onClick={() => go('home')} />
        <button className="player-mini" onClick={() => go('profile')} aria-label={tr('Mon profil', 'My profile')}>
          <Img name="mascotte-orqivana" alt="" width={56} height={56} />
          <span>
            <b>{player.username}</b>
            <small>{tr('Niveau', 'Level')} {progress?.level ?? 1} · {rankLabel(progress?.rank ?? 'Débutant', lang)}</small>
            <XpBar p={progress} label={false} />
          </span>
        </button>
        <div className="top-stat"><b>★ {(progress?.xp ?? 0).toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR')}</b><small>XP</small></div>
        <div className="top-stat"><b>◔ {progress?.xpToday ?? 0}/{progress?.dailyCap ?? 600}</b><small>{tr('XP aujourd’hui', 'XP today')}</small></div>
        <LangToggle />
        <button className="round" onClick={() => go('settings')} aria-label={tr('Paramètres', 'Settings')}>⚙</button>
      </header>

      <aside className="sidebar">
        <nav className="side-links" aria-label="Navigation principale">
          {NAV.map(([id, ico, label]) => (
            <button key={id} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
              <span aria-hidden="true">{ico}</span>{L(label)}
            </button>
          ))}
        </nav>
        <div className="side-note"><span aria-hidden="true">✦</span><b>{tr(<>Prêt à relever<br />un nouveau défi ?</>, <>Ready for<br />a new challenge?</>)}</b><small>{tr('Chaque question est une occasion d’apprendre.', 'Every question is a chance to learn.')}</small></div>
      </aside>

      <main className="main-content">{children}</main>

      <nav className="bottom-nav" aria-label="Navigation mobile">
        {BOTTOM.map(([id, ico, label]) => (
          <button key={id} className={`${page === id ? 'active' : ''} ${id === 'play' ? 'play-btn' : ''}`} onClick={() => go(id)}>
            <b aria-hidden="true">{ico}</b><span>{L(label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
