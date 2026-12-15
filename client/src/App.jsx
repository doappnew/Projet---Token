import React, { useEffect, useState } from 'react';

const styles = {
  page: { fontFamily: 'system-ui, sans-serif', maxWidth: 480, margin: '0 auto', padding: 24 },
  card: { border: '1px solid #ddd', borderRadius: 12, padding: 16, marginTop: 16 },
  button: {
    background: '#6b3fa0', color: '#fff', border: 0, borderRadius: 10,
    padding: '12px 18px', fontSize: 16, cursor: 'pointer',
  },
  muted: { color: '#666', fontSize: 14 },
};

export default function App() {
  const [server, setServer] = useState('vérification…');
  const [player, setPlayer] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.Pi) {
      try {
        window.Pi.init({ version: '2.0' });
      } catch (err) {
        console.log('Pi.init', err);
      }
    }
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setServer(d.ok ? 'actif' : 'problème'))
      .catch(() => setServer('injoignable'));
  }, []);

  async function login() {
    setMessage('');
    if (!window.Pi) {
      setMessage('Ouvrez cette app dans le Pi Browser pour vous connecter.');
      return;
    }
    setBusy(true);
    try {
      const auth = await window.Pi.authenticate(['username', 'payments'], (payment) => {
        // Paiements incomplets : traités plus tard, avec l'étape Premium.
        console.log('Paiement incomplet trouvé', payment?.identifier);
      });
      const res = await fetch('/api/auth/pi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: auth.accessToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'erreur');
      setPlayer(data.player);
    } catch (err) {
      setMessage(`Connexion impossible : ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={styles.page}>
      <h1>Quiz Pi</h1>
      <p style={styles.muted}>Serveur : {server}</p>

      {player ? (
        <div style={styles.card}>
          <p>Bienvenue, <strong>{player.username}</strong></p>
          <p>Points : {player.points}</p>
          <p style={styles.muted}>Le premier quiz arrive à l'étape suivante.</p>
        </div>
      ) : (
        <div style={styles.card}>
          <button style={styles.button} onClick={login} disabled={busy}>
            {busy ? 'Connexion…' : 'Se connecter avec Pi'}
          </button>
          {message && <p style={{ color: '#b00020' }}>{message}</p>}
        </div>
      )}
    </div>
  );
}
