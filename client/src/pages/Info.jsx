import React from 'react';
import { SoonCard } from '../components/ui.jsx';
import { useLang, setLang } from '../i18n.js';

export function Friends() {
  const { tr } = useLang();
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">{tr('COMMUNAUTÉ', 'COMMUNITY')}</span><h1>{tr('Mes amis', 'My friends')}</h1></div>
      <SoonCard icon="♧" title={tr('Ta communauté arrive', 'Your community is coming')} text={tr('L’ajout d’amis, les invitations et les duels ne sont pas encore disponibles. Rien n’est simulé ici.', 'Adding friends, invitations and duels are not available yet. Nothing is simulated here.')} />
    </section>
  );
}

export function Help() {
  const { tr } = useLang();
  const items = [
    ['1', tr('Choisis une catégorie', 'Pick a category'), tr('Dix univers : culture générale, les continents (Afrique, Europe, Asie, Amériques, Océanie), sciences, sport, histoire et crypto / blockchain.', 'Ten universes: general knowledge, the continents (Africa, Europe, Asia, the Americas, Oceania), science, sport, history and crypto / blockchain.')],
    ['2', tr('Réponds avant la fin du temps', 'Answer before time runs out'), tr('Solo : 12 à 15 s par question selon la difficulté. Chrono : 60 s au total. Survie : 3 vies, 10 s par question. Le chronomètre officiel est celui du serveur.', 'Solo: 12 to 15 s per question depending on difficulty. Timer: 60 s in total. Survival: 3 lives, 10 s per question. The official clock is the server’s.')],
    ['3', tr('Apprends à chaque réponse', 'Learn with every answer'), tr('Après chaque question, une explication et une source te permettent de vérifier et de comprendre.', 'After each question, an explanation and a source let you check and understand.')],
    ['4', tr('Progresse en XP', 'Progress with XP'), tr('10 à 30 XP par bonne réponse selon la difficulté, jusqu’à 600 XP par jour. Le défi du jour double l’XP obtenue. Les questions coûtent du QIVA, l’essence du jeu.', '10 to 30 XP per right answer depending on difficulty, up to 600 XP per day. The daily challenge doubles the XP. Questions cost QIVA, the game fuel.')],
    ['5', tr('Joue gratuitement, recharge si tu veux', 'Play free, top up if you want'), tr('Le défi du jour est gratuit. Pour les catégories, chaque question coûte 1 QIVA, une essence de jeu que tu achètes avec Pi. Le QIVA n’a aucune valeur monétaire.', 'The daily challenge is free. In the categories each question costs 1 QIVA, a game fuel you buy with Pi. QIVA has no monetary value.')],
  ];
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">{tr('CENTRE D’AIDE', 'HELP CENTER')}</span><h1>{tr('Comment jouer ?', 'How to play')}</h1></div>
      <div className="help-grid">
        {items.map(([n, t, p]) => <div className="panel help-item" key={n}><b>{n}</b><h3>{t}</h3><p>{p}</p></div>)}
      </div>
      <div className="panel" style={{ marginTop: 13 }}>
        <h3>{tr('Bon à savoir', 'Good to know')}</h3>
        <p className="muted-text">{tr('Pas de jeu d’argent : le QIVA est de l’essence de jeu, achetée en π, qui ne se retire pas et ne s’échange pas. Les défis du jour donnent de l’essence de jeu, jamais d’argent. Les questions de crypto sont éducatives : aucune prédiction de prix, aucun conseil d’investissement. Les XP et les récompenses n’ont aucune valeur financière.', 'No gambling: QIVA is game fuel, bought with π, that cannot be withdrawn or exchanged. The daily challenges give game fuel, never money. The crypto questions are educational: no price prediction, no investment advice. XP and rewards have no financial value.')}</p>
      </div>
    </section>
  );
}

export function Settings({ token, player, setPlayer, onLogout, onSwitchGame, onHelp }) {
  const { tr, lang } = useLang();
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">{tr('PERSONNALISATION', 'PERSONALIZATION')}</span><h1>{tr('Paramètres', 'Settings')}</h1></div>
      <div className="panel settings-list">
        <div><b>{tr('Pseudo', 'Username')}</b><span>{player.username}</span></div>
        <div><b>{tr('Compte Pi', 'Pi account')}</b><span>{tr('Connecté', 'Connected')}</span></div>
        <div><b>{tr('Langue', 'Language')}</b><span>{lang === 'en' ? 'English' : 'Français'} · <button className="ghost-btn" onClick={() => setLang(lang === 'en' ? 'fr' : 'en')}>{lang === 'en' ? 'Français' : 'English'}</button></span></div>
        <div><b>Notifications</b><span>{tr('Bientôt disponible', 'Coming soon')}</span></div>
      </div>
      <p className="muted-text center"><a href="/privacy">{tr('Confidentialité', 'Privacy')}</a> · <a href="/terms">{tr('Conditions d’utilisation', 'Terms of use')}</a></p>
      {onHelp && <button className="ghost-btn wide" onClick={onHelp}>? {tr('Centre d’aide', 'Help center')}</button>}
      {onSwitchGame && <button className="ghost-btn wide" onClick={onSwitchGame}>▦ {tr('Changer de jeu', 'Switch game')}</button>}
      <button className="ghost-btn wide" onClick={onLogout}>{tr('Se déconnecter', 'Sign out')}</button>
    </section>
  );
}
