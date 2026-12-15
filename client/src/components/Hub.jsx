import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, CATEGORIES, CATEGORY_IDS, MODES } from '../brand.js';
import { piAccessToken } from './Auth.jsx';

const Icon = ({ d, size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const NAV = [
  { id: 'home', label: 'Accueil', d: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10' },
  { id: 'ranking', label: 'Classement', d: 'M8 4h8v5a4 4 0 01-8 0zM12 13v4M8 21h8' },
  { id: 'profile', label: 'Profil', d: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6' },
];

export function LevelRing({ p, size = 96 }) {
  const pct = p ? Math.min(1, p.xpInLevel / p.xpNeeded) : 0;
  const r = 40, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Niveau ${p?.level ?? 1}`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="#120f38" strokeWidth="9" />
      <circle cx="50" cy="50" r={r} fill="none" stroke="url(#g)" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset .9s ease' }} />
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stopColor="#f5c451" /><stop offset="1" stopColor="#ffdf8a" /></linearGradient></defs>
      <text x="50" y="47" textAnchor="middle" fontSize="11" fill="#a7a3d6">NIVEAU</text>
      <text x="50" y="68" textAnchor="middle" fontSize="26" fontWeight="800" fill="#f3f1ff">{p?.level ?? 1}</text>
    </svg>
  );
}

export function ProgressCard({ p }) {
  if (!p) return null;
  return (
    <div className="card prog">
      <LevelRing p={p} />
      <div>
        <div className="rank">{p.rank}</div>
        <div className="muted">{p.xpInLevel} / {p.xpNeeded} XP</div>
        <div className="muted" style={{ marginTop: 4 }}>Aujourd’hui : {p.xpToday ?? 0} / {p.dailyCap ?? 600}</div>
      </div>
    </div>
  );
}

function Board({ players, compact }) {
  if (!players) return <p className="muted">Chargement…</p>;
  if (!players.length) return <p className="muted">Personne n’est encore classé. Sois le premier !</p>;
  return (
    <ol className="board">
      {players.slice(0, compact ? 5 : 10).map((p) => (
        <li key={p.rank} className={p.me ? 'me' : ''}>
          <span className="pos">{p.rank}</span>
          <span className="name">{p.username}</span>
          <span className="lvl">Niv. {p.level}</span>
          <b>{p.xp} XP</b>
        </li>
      ))}
    </ol>
  );
}

export default function Hub({ token, player, setPlayer, onPlay, onLogout, progress }) {
  const [view, setView] = useState('home');
  const [mode, setMode] = useState('solo');
  const [cats, setCats] = useState([]);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    api('/api/game/categories', { token }).then((d) => setCats(d.categories)).catch((e) => setError(e.message));
    api('/api/game/leaderboard', { token }).then((d) => setBoard(d.players)).catch(() => setBoard([]));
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

  const home = (
    <div className="home">
      <aside className="left">
        <ProgressCard p={progress} />
        <div className="card daily">
          <div className="tag">DÉFI DU JOUR</div>
          <strong>Le même défi pour tous</strong>
          <span className="muted">Bientôt disponible</span>
        </div>
      </aside>

      <section className="center">
        <div className="grid">
          {CATEGORY_IDS.map((id) => {
            const c = CATEGORIES[id];
            const n = count(id);
            return (
              <button key={id} className="cat" style={{ '--c': c.color }} disabled={n < 3} onClick={() => onPlay(id, mode)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={c.icon} /></svg>
                <span>
                  <strong>{c.label}</strong>
                  <small>{n < 3 ? 'Bientôt' : `${n} questions`}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="modes" role="tablist" aria-label="Mode de jeu">
          {MODES.map((m) => (
            <button key={m.id} role="tab" aria-selected={mode === m.id} disabled={m.soon}
              className={`mode ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)}>
              <Icon d={m.icon} size={20} />
              <span><b>{m.label}</b><small>{m.hint}</small></span>
            </button>
          ))}
        </div>
      </section>

      <aside className="right">
        <div className="card">
          <h3>Meilleurs joueurs</h3>
          <Board players={board} compact />
        </div>
      </aside>
    </div>
  );

  const ranking = (
    <div className="page"><div className="card"><h3>Classement</h3><Board players={board} /></div></div>
  );

  const profile = (
    <div className="page">
      <div className="card">
        <h3>{player.username}</h3>
        <p className="muted">{player.email || 'Compte Pi'} · {player.hasPi ? 'Compte Pi lié' : 'Compte Pi non lié'}</p>
        {!player.hasPi && <button className="btn ghost" onClick={linkPi}>Lier mon compte Pi (dans le Pi Browser)</button>}
        <button className="btn ghost" onClick={onLogout}>Se déconnecter</button>
        {info && <p className="okmsg">{info}</p>}
      </div>
    </div>
  );

  return (
    <div className="stage">
      <header className="topbar">
        <h1 className="wordmark">{APP_NAME}</h1>
        <div className="chips">
          <span className="chip">XP <b>{progress?.xp ?? 0}</b></span>
          <span className="chip">Niv. <b>{progress?.level ?? 1}</b></span>
          <span className="chip">{progress?.rank ?? 'Débutant'}</span>
          <span className="chip user">{player.username}</span>
        </div>
      </header>
      <nav className="rail" aria-label="Navigation">
        {NAV.map((n) => (
          <button key={n.id} className={view === n.id ? 'on' : ''} onClick={() => setView(n.id)}>
            <Icon d={n.d} /><span>{n.label}</span>
          </button>
        ))}
      </nav>
      <main className="main">
        {view === 'home' ? home : view === 'ranking' ? ranking : profile}
        {error && <p className="err">{error}</p>}
      </main>
    </div>
  );
}
