import React, { useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, APP_TAGLINE } from '../brand.js';
import { Img } from './ui.jsx';

export async function piAccessToken() {
  if (!window.Pi) throw new Error('Ouvrez cette app dans le Pi Browser pour utiliser Pi.');
  const auth = await window.Pi.authenticate(['username', 'payments'], (p) => {
    // Achat interrompu : l'identifiant est gardé, la boutique le termine côté serveur après la connexion.
    if (p?.identifier) { try { sessionStorage.setItem('orq_incomplete_payment', p.identifier); } catch { /* ignoré */ } }
  });
  return auth.accessToken;
}

// Termine (ou annule) un achat resté en suspens ; le serveur vérifie tout auprès de Pi.
export async function flushIncomplete(token) {
  let id = ''; try { id = sessionStorage.getItem('orq_incomplete_payment') || ''; } catch { /* ignoré */ }
  if (!id) return null;
  try {
    const d = await api('/api/shop/payments/incomplete', { method: 'POST', token, body: { paymentId: id } });
    try { sessionStorage.removeItem('orq_incomplete_payment'); } catch { /* ignoré */ }
    return d;
  } catch { return null; }
}

export default function Auth({ onOpen, server }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const piLogin = async () => {
    setError(''); setBusy(true);
    try { onOpen(await api('/api/auth/pi', { method: 'POST', body: { accessToken: await piAccessToken() } })); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const inPi = typeof window !== 'undefined' && !!window.Pi;
  return (
    <div className="auth-page">
      <div className="auth-art"><Img name="mascotte-orqivana" alt="Mascotte officielle ORQIVANA" width={416} height={415} /></div>
      <div className="auth-card panel">
        <h1 className="wordmark">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <p className="muted-text center">La connexion se fait uniquement avec ton compte Pi.</p>
        <button className="gold-btn wide" onClick={piLogin} disabled={busy}>{busy ? 'Connexion…' : 'Se connecter avec Pi'}</button>
        {!inPi && <p className="muted-text center">Ouvre ORQIVANA dans le Pi Browser pour te connecter.</p>}
        {error && <p className="err" role="alert">{error}</p>}
        <p className="muted-text center"><a href="/privacy">Confidentialité</a> · <a href="/terms">Conditions</a></p>
        <p className="muted-text center">Serveur : {server}</p>
      </div>
    </div>
  );
}
