import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { piReceiveAccessToken } from './Auth.jsx';

// TEST DE RÉCEPTION (Pi Testnet uniquement). Composant amovible : ne pas l'inclure dans la version Mainnet.
// L'application ENVOIE quelques Test-Pi au pionnier : ce n'est pas un paiement fait par lui.
const LABEL = { reserve: 'Réservé', envoi: 'Envoi en cours…', envoye: 'Envoyé, finalisation…', complete: 'Reçu ✅', a_verifier: 'En vérification par l’équipe', echoue: 'Échec' };

export default function TestReceive({ token }) {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api('/api/test-receive/status', { token }).then(setS).catch(() => setS(null)); }, [token]);
  useEffect(load, [load]);
  if (!s || !s.enabled) return null;           // éteint par défaut : rien à afficher
  const go = async () => {
    setBusy(true); setMsg('');
    try {
      // Pi n'accepte d'envoyer un paiement à un pionnier que s'il a accordé « payments » et « wallet_address » dans cette session.
      setMsg('Connexion à Pi…');
      let accessToken;
      try { accessToken = await piReceiveAccessToken(); }
      catch (err) {
        setMsg(/Pi Browser/.test(String(err?.message)) ? err.message : 'Autorise l’accès à ton portefeuille Pi (wallet) puis réessaie.');
        setBusy(false); return;                  // fenêtre de Pi refusée : le serveur n'est pas appelé
      }
      setMsg('');
      const r = await api('/api/test-receive', { method: 'POST', token, body: { accessToken } }); setMsg(r.status === 'complete' ? 'Test-Pi envoyés. Vérifie ton Pi Wallet Testnet.' : (LABEL[r.status] || 'Demande enregistrée.')); }
    catch (e) { setMsg(e.message); }
    setBusy(false); load();
  };
  return (
    <div className="panel">
      <h3>Test de réception</h3>
      <p className="muted-text">L’application t’envoie quelques Test-Pi pour vérifier la réception (Pi Testnet, sans valeur). Ce n’est pas un paiement de ta part.</p>
      <p><b>{s.remaining}</b> place(s) restante(s) sur {s.max}.</p>
      {s.mine ? <p>Ta demande : <b>{LABEL[s.mine.status] || s.mine.status}</b>{s.mine.amount ? ` · ${s.mine.amount} Test-Pi` : ''}</p>
        : <button className="gold-btn" disabled={busy || !s.open || s.remaining < 1} onClick={go}>{busy ? 'Envoi…' : 'Recevoir mes Test-Pi'}</button>}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
