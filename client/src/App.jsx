import React, { useEffect, useState } from 'react';

const styles = {
  page: { fontFamily: 'system-ui, sans-serif', maxWidth: 480, margin: '0 auto', padding: 24 },
  card: { border: '1px solid #ddd', borderRadius: 12, padding: 16, marginTop: 16 },
  button: {
    background: '#6b3fa0', color: '#fff', border: 0, borderRadius: 10,
    padding: '12px 18px', fontSize: 16, cursor: 'pointer', width: '100%', marginTop: 8,
  },
  secondary: {
    background: '#fff', color: '#6b3fa0', border: '1px solid #6b3fa0', borderRadius: 10,
    padding: '12px 18px', fontSize: 16, cursor: 'pointer', width: '100%', marginTop: 8,
  },
  input: {
    display: 'block', width: '100%', boxSizing: 'border-box', padding: 12, fontSize: 16,
    border: '1px solid #bbb', borderRadius: 8, marginTop: 8,
  },
  tabs: { display: 'flex', gap: 8 },
  muted: { color: '#666', fontSize: 14 },
  error: { color: '#b00020' },
  ok: { color: '#1b6e2d' },
};

const ERRORS = {
  invalid_email: 'Adresse email invalide.',
  invalid_username: 'Pseudo invalide : 3 à 24 caractères (lettres, chiffres, _ . -).',
  invalid_password: 'Mot de passe invalide : 8 caractères minimum.',
  invalid_credentials: 'Email ou mot de passe incorrect.',
  email_taken: 'Cette adresse email est déjà utilisée.',
  username_taken: 'Ce pseudo est déjà pris.',
  too_many_attempts: 'Trop d’essais. Réessayez dans quelques minutes.',
  server_not_configured: 'Le serveur n’est pas encore configuré.',
  pi_verification_failed: 'Pi n’a pas pu confirmer votre compte.',
  pi_unreachable: 'Pi est injoignable pour le moment.',
  already_linked: 'Un compte Pi est déjà lié.',
  pi_already_used: 'Ce compte Pi est déjà lié à un autre joueur.',
  unauthorized: 'Session expirée. Reconnectez-vous.',
};

const STORAGE_KEY = 'quizpi_session';
const readToken = () => { try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; } };
const saveToken = (t) => { try { t ? localStorage.setItem(STORAGE_KEY, t) : localStorage.removeItem(STORAGE_KEY); } catch { /* ignoré */ } };

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(ERRORS[data.error] || 'Une erreur est survenue. Réessayez.');
  return data;
}

async function piAccessToken() {
  if (!window.Pi) throw new Error('Ouvrez cette app dans le Pi Browser pour utiliser Pi.');
  const auth = await window.Pi.authenticate(['username', 'payments'], (payment) => {
    // Paiements incomplets : traités plus tard, avec l'étape Premium.
    console.log('Paiement incomplet trouvé', payment?.identifier);
  });
  return auth.accessToken;
}

export default function App() {
  const [server, setServer] = useState('vérification…');
  const [token, setToken] = useState(readToken());
  const [player, setPlayer] = useState(null);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [message, setMessage] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const fail = (err) => setMessage({ text: err.message, ok: false });

  useEffect(() => {
    if (window.Pi) {
      try { window.Pi.init({ version: '2.0' }); } catch (err) { console.log('Pi.init', err); }
    }
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setServer(d.ok ? 'actif' : 'problème'))
      .catch(() => setServer('injoignable'));
  }, []);

  // Reprend la session enregistrée
  useEffect(() => {
    if (!token) return;
    api('/api/me', { token })
      .then((d) => setPlayer(d.player))
      .catch(() => { saveToken(''); setToken(''); });
  }, [token]);

  function open(data) {
    saveToken(data.token);
    setToken(data.token);
    setPlayer(data.player);
    setMessage({ text: '', ok: false });
    setForm({ email: '', username: '', password: '' });
  }

  async function run(task) {
    setMessage({ text: '', ok: false });
    setBusy(true);
    try { await task(); } catch (err) { fail(err); } finally { setBusy(false); }
  }

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const body = mode === 'register'
        ? { email: form.email, username: form.username, password: form.password }
        : { email: form.email, password: form.password };
      open(await api(`/api/auth/${mode}`, { method: 'POST', body }));
    });
  };

  const loginWithPi = () => run(async () => {
    open(await api('/api/auth/pi', { method: 'POST', body: { accessToken: await piAccessToken() } }));
  });

  const linkPi = () => run(async () => {
    const d = await api('/api/link/pi', { method: 'POST', token, body: { accessToken: await piAccessToken() } });
    setPlayer(d.player);
    setMessage({ text: 'Compte Pi lié avec succès.', ok: true });
  });

  const logout = () => { saveToken(''); setToken(''); setPlayer(null); };

  return (
    <div style={styles.page}>
      <h1>Quiz Pi</h1>
      <p style={styles.muted}>Serveur : {server}</p>

      {player ? (
        <div style={styles.card}>
          <p>Bienvenue, <strong>{player.username}</strong></p>
          <p>Points : {player.points}</p>
          <p style={styles.muted}>
            {player.hasPi ? 'Compte Pi lié.' : 'Votre compte Pi n’est pas encore lié.'}
          </p>
          {!player.hasPi && (
            <button style={styles.secondary} onClick={linkPi} disabled={busy}>
              Lier mon compte Pi (dans le Pi Browser)
            </button>
          )}
          <button style={styles.secondary} onClick={logout}>Se déconnecter</button>
          <p style={styles.muted}>Le premier quiz arrive à l'étape suivante.</p>
        </div>
      ) : (
        <div style={styles.card}>
          <div style={styles.tabs}>
            <button style={mode === 'login' ? styles.button : styles.secondary} onClick={() => setMode('login')}>Connexion</button>
            <button style={mode === 'register' ? styles.button : styles.secondary} onClick={() => setMode('register')}>Inscription</button>
          </div>

          <form onSubmit={submit}>
            <input style={styles.input} type="email" placeholder="Email" autoComplete="email"
              value={form.email} onChange={set('email')} required />
            {mode === 'register' && (
              <input style={styles.input} type="text" placeholder="Pseudo (3 à 24 caractères)" autoComplete="username"
                value={form.username} onChange={set('username')} required />
            )}
            <input style={styles.input} type="password" placeholder="Mot de passe (8 caractères minimum)"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={form.password} onChange={set('password')} required />
            <button style={styles.button} type="submit" disabled={busy}>
              {busy ? 'Patientez…' : mode === 'register' ? 'Créer mon compte' : 'Me connecter'}
            </button>
          </form>

          <p style={styles.muted}>ou</p>
          <button style={styles.secondary} onClick={loginWithPi} disabled={busy}>Se connecter avec Pi</button>
        </div>
      )}

      {message.text && <p style={message.ok ? styles.ok : styles.error}>{message.text}</p>}
    </div>
  );
}
