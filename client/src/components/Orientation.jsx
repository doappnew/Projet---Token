import React, { useEffect, useState } from 'react';

// L'application est pensée en paysage (salle de jeu). Un navigateur ne peut pas forcer la rotation :
// on invite le joueur à tourner son téléphone, mais il peut continuer en portrait.
export default function Orientation({ children }) {
  const query = '(orientation: portrait) and (max-width: 700px)';
  const [portrait, setPortrait] = useState(() => window.matchMedia?.(query).matches ?? false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m) return undefined;
    const on = () => setPortrait(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  return (
    <>
      {children}
      {portrait && !dismissed && (
        <div className="rotate">
          <svg viewBox="0 0 64 64" width="84" height="84" aria-hidden="true">
            <rect x="22" y="8" width="20" height="36" rx="4" fill="none" stroke="#f5c451" strokeWidth="3" />
            <path d="M14 50a22 22 0 0036 6M50 56l2-8-8 2" fill="none" stroke="#f5c451" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2>Tourne ton téléphone</h2>
          <p className="muted">ORQIVANA est une salle de jeu : elle se joue en paysage.</p>
          <button className="btn ghost" style={{ maxWidth: 260 }} onClick={() => setDismissed(true)}>Continuer en portrait</button>
        </div>
      )}
    </>
  );
}
