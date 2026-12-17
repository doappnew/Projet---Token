import React, { useEffect, useState } from 'react';

// Scène de fin de course : la moto s'arrête, le pilote descend, marche jusqu'au coffre et l'ouvre.
// Les pièces montrées ici sont un APERÇU visuel : rien n'est crédité pour l'instant.
function Pilot() {
  return (
    <svg className="ch-pilot" viewBox="0 0 60 110" aria-hidden="true">
      <g className="ch-leg l"><rect x="19" y="62" width="9" height="38" rx="4" fill="#0f2a5e" /><rect x="17" y="94" width="14" height="8" rx="3" fill="#111" /></g>
      <g className="ch-leg r"><rect x="32" y="62" width="9" height="38" rx="4" fill="#0f2a5e" /><rect x="30" y="94" width="14" height="8" rx="3" fill="#111" /></g>
      <rect x="14" y="30" width="32" height="42" rx="12" fill="#1c4fb5" /><rect x="14" y="48" width="32" height="6" fill="#ffca35" />
      <g className="ch-arm"><rect x="40" y="34" width="8" height="30" rx="4" fill="#1c4fb5" /><circle cx="44" cy="66" r="5" fill="#222" /></g>
      <rect x="8" y="34" width="8" height="30" rx="4" fill="#1c4fb5" />
      <circle cx="30" cy="18" r="15" fill="#f5f7ff" /><path d="M18 17 h24 v7 a8 8 0 0 1 -8 8 h-8 a8 8 0 0 1 -8 -8z" fill="#112" /><rect x="22" y="3" width="16" height="4" rx="2" fill="#ffca35" />
    </svg>
  );
}
export function Chest({ open }) {
  return (
    <svg className={`ch-chest${open ? ' open' : ''}`} viewBox="0 0 120 90" aria-hidden="true">
      <defs>
        <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a0612a" /><stop offset="1" stopColor="#5d3412" /></linearGradient>
        <linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe36a" /><stop offset="1" stopColor="#d89412" /></linearGradient>
      </defs>
      <rect x="8" y="40" width="104" height="46" rx="6" fill="url(#wd)" stroke="#3b1f0a" strokeWidth="2" />
      <rect x="8" y="52" width="104" height="8" fill="url(#gd)" /><rect x="22" y="40" width="9" height="46" fill="url(#gd)" /><rect x="89" y="40" width="9" height="46" fill="url(#gd)" />
      <g className="ch-lid"><path d="M8 40 V30 a30 24 0 0 1 104 0 V40z" fill="url(#wd)" stroke="#3b1f0a" strokeWidth="2" /><rect x="22" y="14" width="9" height="26" fill="url(#gd)" /><rect x="89" y="14" width="9" height="26" fill="url(#gd)" /></g>
      <rect x="53" y="46" width="14" height="16" rx="3" fill="url(#gd)" stroke="#7a4a05" strokeWidth="1.5" /><circle cx="60" cy="53" r="2.5" fill="#5a3300" />
    </svg>
  );
}

export default function ChestScene({ stars, onDone, daily }) {
  const [phase, setPhase] = useState('walk'); // walk -> ready -> open
  useEffect(() => { if (phase !== 'walk') return undefined; const t = setTimeout(() => setPhase('ready'), 2300); return () => clearTimeout(t); }, [phase]);
  const coins = 50 + 50 * Math.max(1, stars);
  return (
    <div className="ch-scene" role="dialog" aria-label="Coffre de fin de course">
      <div className="ch-ground" aria-hidden="true" />
      <div className="ch-stage">
        <div className={`ch-walker ${phase === 'walk' ? 'walking' : 'stopped'}`}><Pilot /></div>
        <button className="ch-chestbtn" disabled={phase !== 'ready'} onClick={() => setPhase('open')} aria-label="Ouvrir le coffre">
          <Chest open={phase === 'open'} />
          {phase === 'open' && <span className="ch-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30}deg`, '--d': `${0.04 * i}s` }}>🪙</i>)}</span>}
        </button>
      </div>
      <div className="ch-text">
        {phase === 'walk' && <h2>Le pilote descend…</h2>}
        {phase === 'ready' && <><h2>Un coffre t'attend !</h2><button className="gold-btn wide" onClick={() => setPhase('open')}>Ouvrir le coffre</button></>}
        {phase === 'open' && <><h2>🪙 {coins} pièces</h2><p className="mr-note">{daily ? 'Course du jour envoyée : le serveur valide ton temps. Le lot QIVA est partagé après minuit UTC.' : 'Aperçu : les pièces ne sont pas créditées. Seule la « Course du jour » compte pour le lot.'}</p><button className="gold-btn wide" onClick={onDone}>Continuer</button></>}
      </div>
    </div>
  );
}
