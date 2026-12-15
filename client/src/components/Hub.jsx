import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, CATEGORIES, CATEGORY_IDS } from '../brand.js';
import { piAccessToken } from './Auth.jsx';

export function ProgressCard({ p }) {
  if (!p) return null;
  const pct = Math.min(100, Math.round((p.xpInLevel / p.xpNeeded) * 100));
  return (
    <div className="card level-card">
      <div className="row">
        <h3>Niveau {p.level} · <span className="rank">{p.rank}</span></h3>
        <span className="muted">{p.xpInLevel} / {p.xpNeeded} XP</span>
      </div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default function Hub({ token, player, setPlayer, onPlay, onLogout, progress }) {
  const [cats, setCats] = useState([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    api('/api/game/categories', { token }).then((d) => setCats(d.categories)).catch((e) => setError(e.message));
  }, [token]);

  const count = (id) => cats.find((c) => c.id === id)?.questions ?? 0;

  async function linkPi() {
    setError(''); setInfo('');
    try {
      const d = await api('/api/link/pi', { method: 'POST', token, body: { accessToken: await piAccessToken() } });
      setPlayer(d.player);
      setInfo('Compte Pi lié avec succès.');
    } catch (e) { setError(e.message); }
  }

  return (
    <div className="app">
      <div className="header">
        <div>
          <h1 className="wordmark" style={{ fontSize: 22 }}>{APP_NAME}</h1>
          <span className="muted">Bonjour, {player.username}</span>
        </div>
        <div className="chips">
          <span className="chip">XP <b>{progress?.xp ?? 0}</b></span>
          <span className="chip">Niv. <b>{progress?.level ?? 1}</b></span>
        </div>
      </div>

      <ProgressCard p={progress} />
      {progress && (
        <p className="muted" style={{ marginBottom: 0 }}>
          XP gagnés aujourd’hui : {progress.xpToday} / {progress.dailyCap}
        </p>
      )}

      <h2 style={{ marginTop: 22, fontSize: 18 }}>Choisis une catégorie</h2>
      <div className="grid">
        {CATEGORY_IDS.map((id) => {
          const c = CATEGORIES[id];
          const n = count(id);
          return (
            <button key={id} className="cat" style={{ '--c': c.color }} disabled={n < 3} onClick={() => onPlay(id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={c.icon} /></svg>
              <span>
                <strong>{c.label}</strong>
                <small>{n < 3 ? 'Bientôt disponible' : `${n} questions`}</small>
              </span>
            </button>
          );
        })}
      </div>

      {error && <p className="err">{error}</p>}
      {info && <p className="okmsg">{info}</p>}

      <div className="card">
        <p className="muted" style={{ margin: 0 }}>
          {player.hasPi ? 'Compte Pi lié.' : 'Votre compte Pi n’est pas encore lié.'}
        </p>
        {!player.hasPi && <button className="btn ghost" onClick={linkPi}>Lier mon compte Pi (dans le Pi Browser)</button>}
        <button className="btn ghost" onClick={onLogout}>Se déconnecter</button>
      </div>
    </div>
  );
}
