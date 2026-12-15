import React, { useState } from 'react';
import { api } from '../api.js';
import { SoonCard } from '../components/ui.jsx';
import { piAccessToken } from '../components/Auth.jsx';

export function Friends() {
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">COMMUNAUTÉ</span><h1>Mes amis</h1></div>
      <SoonCard icon="♧" title="Ta communauté arrive" text="L’ajout d’amis, les invitations et les duels ne sont pas encore disponibles. Rien n’est simulé ici." />
    </section>
  );
}

export function Help() {
  const items = [
    ['1', 'Choisis une catégorie', 'Six univers : culture générale, Afrique, sciences, sport, histoire et crypto / blockchain.'],
    ['2', 'Réponds avant la fin du temps', 'Solo : 15 s par question. Chrono : 60 s au total. Survie : 3 vies, 10 s par question. Le chronomètre officiel est celui du serveur.'],
    ['3', 'Apprends à chaque réponse', 'Après chaque question, une explication et une source te permettent de vérifier et de comprendre.'],
    ['4', 'Gagne de l’XP', '10 à 30 XP par bonne réponse selon la difficulté, jusqu’à 600 XP par jour. Le défi du jour double l’XP gagnée.'],
  ];
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">CENTRE D’AIDE</span><h1>Comment jouer ?</h1></div>
      <div className="help-grid">
        {items.map(([n, t, p]) => <div className="panel help-item" key={n}><b>{n}</b><h3>{t}</h3><p>{p}</p></div>)}
      </div>
      <div className="panel" style={{ marginTop: 13 }}>
        <h3>Bon à savoir</h3>
        <p className="muted-text">Les questions de crypto sont éducatives : aucune prédiction de prix, aucun conseil d’investissement. Les XP et les récompenses n’ont aucune valeur financière.</p>
      </div>
    </section>
  );
}

export function Settings({ token, player, setPlayer, onLogout, onSwitchGame }) {
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);
  async function linkPi() {
    setBusy(true); setMsg({ text: '', ok: false });
    try {
      const d = await api('/api/link/pi', { method: 'POST', token, body: { accessToken: await piAccessToken() } });
      setPlayer(d.player); setMsg({ text: 'Compte Pi lié avec succès.', ok: true });
    } catch (e) { setMsg({ text: e.message, ok: false }); } finally { setBusy(false); }
  }
  return (
    <section className="content-page">
      <div className="page-heading"><span className="eyebrow">PERSONNALISATION</span><h1>Paramètres</h1></div>
      <div className="panel settings-list">
        <div><b>Pseudo</b><span>{player.username}</span></div>
        <div><b>Email</b><span>{player.email || 'Compte Pi uniquement'}</span></div>
        <div><b>Compte Pi</b><span>{player.hasPi ? 'Lié' : 'Non lié'}</span></div>
        <div><b>Langue</b><span>Français</span></div>
        <div><b>Notifications</b><span>Bientôt disponible</span></div>
      </div>
      {!player.hasPi && <button className="ghost-btn wide" disabled={busy} onClick={linkPi}>Lier mon compte Pi (dans le Pi Browser)</button>}
      {msg.text && <p className={msg.ok ? 'okmsg' : 'err'} role="status">{msg.text}</p>}
      {onSwitchGame && <button className="ghost-btn wide" onClick={onSwitchGame}>▦ Changer de jeu</button>}
      <button className="ghost-btn wide" onClick={onLogout}>Se déconnecter</button>
    </section>
  );
}
