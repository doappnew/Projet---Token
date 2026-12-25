import React, { useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, APP_TAGLINE } from '../brand.js';
import { Img, LangToggle } from './ui.jsx';
import { useLang, getLang } from '../i18n.js';
const T = (fr, en) => (getLang() === 'en' ? en : fr);

export async function piAccessToken() {
  if (!window.Pi) throw new Error(T('Ouvrez cette app dans le Pi Browser pour utiliser Pi.', 'Open this app in Pi Browser to use Pi.'));
  const auth = await window.Pi.authenticate(['username', 'payments'], (p) => {
    // Achat interrompu : l'identifiant est gardé, la boutique le termine côté serveur après la connexion.
    if (p?.identifier) { try { sessionStorage.setItem('orq_incomplete_payment', p.identifier); } catch { /* ignoré */ } }
  });
  return auth.accessToken;
}

// Test de réception (A2U) : Pi exige que le pionnier accorde « payments » ET « wallet_address » dans la session en cours.
// Fonction séparée : piAccessToken() et la connexion normale ne changent pas.
export async function piReceiveAccessToken() {
  if (!window.Pi) throw new Error(T('Ouvrez cette app dans le Pi Browser pour utiliser Pi.', 'Open this app in Pi Browser to use Pi.'));
  const auth = await window.Pi.authenticate(['username', 'payments', 'wallet_address'], (p) => {
    if (p?.identifier) { try { sessionStorage.setItem('orq_incomplete_payment', p.identifier); } catch { /* ignoré */ } }
  });
  return auth.accessToken;
}

// Lance un paiement Pi. Le SDK exige une authentification (portée « payments ») dans la page en cours : sinon createPayment ne fait rien.
// onStatus reçoit des messages d'étape visibles ; un délai prévient si le portefeuille Pi ne s'ouvre pas.
export async function startPiPayment(payment, callbacks, onStatus = () => {}) {
  if (!window.Pi) throw new Error(T('Les achats en Pi fonctionnent uniquement dans le Pi Browser.', 'Pi purchases only work inside Pi Browser.'));
  onStatus(T('Connexion à Pi…', 'Connecting to Pi…'));
  await window.Pi.authenticate(['username', 'payments'], (p) => {
    if (p?.identifier) { try { sessionStorage.setItem('orq_incomplete_payment', p.identifier); } catch { /* ignoré */ } onStatus(T('Un paiement précédent est en suspens : il sera terminé à la prochaine ouverture.', 'A previous payment is pending: it will be completed the next time you open the app.')); }
  });
  onStatus(T('Ouverture du paiement Pi…', 'Opening the Pi payment…'));
  let opened = false;
  const mark = (fn) => (...a) => { opened = true; return fn?.(...a); };
  const timer = setTimeout(() => { if (!opened) onStatus(T('Le paiement Pi ne s’ouvre pas. Ferme puis rouvre l’app dans le Pi Browser et réessaie.', 'The Pi payment will not open. Close and reopen the app in Pi Browser, then try again.')); }, 20000);
  const done = (fn) => (...a) => { clearTimeout(timer); return fn?.(...a); };
  window.Pi.createPayment(payment, {
    onReadyForServerApproval: mark(callbacks.onReadyForServerApproval),
    onReadyForServerCompletion: mark(done(callbacks.onReadyForServerCompletion)),
    onCancel: mark(done(callbacks.onCancel)),
    onError: mark(done(callbacks.onError)),
  });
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
  const { tr } = useLang();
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
      <LangToggle className="top" />
      <div className="auth-art"><Img name="mascotte-orqivana" alt="Mascotte officielle ORQIVANA" width={416} height={415} /></div>
      <div className="auth-card panel">
        <h1 className="wordmark">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <LangToggle className="center" />
        <p className="muted-text center">{tr('La connexion se fait uniquement avec ton compte Pi.', 'Sign-in is only done with your Pi account.')}</p>
        <button className="gold-btn wide" onClick={piLogin} disabled={busy}>{busy ? tr('Connexion…', 'Signing in…') : tr('Se connecter avec Pi', 'Sign in with Pi')}</button>
        {!inPi && <p className="muted-text center">{tr('Ouvre ORQIVANA dans le Pi Browser pour te connecter.', 'Open ORQIVANA in Pi Browser to sign in.')}</p>}
        {error && <p className="err" role="alert">{error}</p>}
        <p className="muted-text center"><a href="/privacy">{tr('Confidentialité', 'Privacy')}</a> · <a href="/terms">{tr('Conditions', 'Terms')}</a></p>
        <p className="muted-text center">{tr('Serveur', 'Server')} : {{ actif: tr('actif', 'online'), 'problème': tr('problème', 'problem'), injoignable: tr('injoignable', 'unreachable'), 'vérification…': tr('vérification…', 'checking…') }[server] || server}</p>
      </div>
    </div>
  );
}
