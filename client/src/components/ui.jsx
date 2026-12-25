import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, taglineFor, asset } from '../brand.js';
import { useLang, setLang } from '../i18n.js';

export const Img = ({ name, alt = '', className, width, height }) => (
  <img src={asset(name)} alt={alt} className={className} width={width} height={height} loading="lazy" decoding="async" />
);

export function Logo({ onClick }) {
  const { lang, tr } = useLang();
  return (
    <button className="brand" onClick={onClick} aria-label={`${APP_NAME}, ${tr('accueil', 'home')}`}>
      <img className="brand-logo" src="/assets/logo-orqivana-rond.webp" alt="" width="44" height="44" style={{ width: 44, height: 44, borderRadius: '50%', flex: 'none' }} />
      <span>{APP_NAME}<small>{taglineFor(lang)}</small></span>
    </button>
  );
}

export function XpBar({ p, label = true }) {
  const pct = p ? Math.min(100, Math.round((p.xpInLevel / p.xpNeeded) * 100)) : 0;
  return (
    <div>
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></div>
      {label && p && <small className="xp-label">{p.xpInLevel} / {p.xpNeeded} XP</small>}
    </div>
  );
}

// Charge une route de l'API et gère chargement / erreur / session expirée.
export function useApi(path, token, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    api(path, { token })
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((e) => setState({ data: null, error: e.message, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, token, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export function State({ loading, error, onRetry, children }) {
  const { tr } = useLang();
  if (loading) return <p className="state" role="status">{tr('Chargement…', 'Loading…')}</p>;
  if (error) return (
    <div className="state" role="alert">
      <p>{error}</p>
      {onRetry && <button className="ghost-btn" onClick={onRetry}>{tr('Réessayer', 'Try again')}</button>}
    </div>
  );
  return children;
}

export function Board({ players, empty, limit }) {
  const { tr, loc } = useLang();
  if (!players?.length) return <p className="muted-text">{empty || tr('Personne n’est encore classé. Sois le premier !', 'Nobody is ranked yet. Be the first!')}</p>;
  return (
    <ol className="board">
      {players.slice(0, limit || players.length).map((p) => (
        <li key={p.rank} className={p.me ? 'me' : ''}>
          <b className="rank-number">{p.rank}</b>
          <span className="avatar-dot" aria-hidden="true">{p.username.slice(0, 1).toUpperCase()}</span>
          <span className="who">{p.username}{p.me && <em> ({tr('toi', 'you')})</em>}<small>{tr('Niveau', 'Level')} {p.level}</small></span>
          <strong>{p.xp.toLocaleString(loc)} XP</strong>
        </li>
      ))}
    </ol>
  );
}

export function SoonCard({ icon, title, text }) {
  const { tr } = useLang();
  return (
    <div className="panel empty-state">
      <span aria-hidden="true">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <em className="soon-tag">{tr('Bientôt disponible', 'Coming soon')}</em>
    </div>
  );
}

// Bouton FR / EN : choix de la langue de l'interface.
export function LangToggle({ className = '' }) {
  const { lang } = useLang();
  return (
    <div className={`lang-toggle ${className}`} role="group" aria-label="Langue / Language">
      {['fr', 'en'].map((l) => (
        <button key={l} type="button" className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}
