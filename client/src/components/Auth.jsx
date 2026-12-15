import React, { useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, APP_TAGLINE } from '../brand.js';

async function piAccessToken() {
  if (!window.Pi) throw new Error('Ouvrez cette app dans le Pi Browser pour utiliser Pi.');
  const auth = await window.Pi.authenticate(['username', 'payments'], (p) => {
    console.log('Paiement incomplet trouvé', p?.identifier);
  });
  return auth.accessToken;
}
export { piAccessToken };

export default function Auth({ onOpen, server }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm((x) => ({ ...x, [f]: e.target.value }));

  async function run(task) {
    setError(''); setBusy(true);
    try { onOpen(await task()); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const submit = (e) => {
    e.preventDefault();
    run(() => api(`/api/auth/${mode}`, {
      method: 'POST',
      body: mode === 'register'
        ? { email: form.email, username: form.username, password: form.password }
        : { email: form.email, password: form.password },
    }));
  };
  const piLogin = () => run(async () => api('/api/auth/pi', { method: 'POST', body: { accessToken: await piAccessToken() } }));

  return (
    <div className="app">
      <div style={{ textAlign: 'center', marginTop: 28 }}>
        <h1 className="wordmark" style={{ fontSize: 34 }}>{APP_NAME}</h1>
        <p className="muted">{APP_TAGLINE}</p>
      </div>
      <div className="card">
        <div className="tabs">
          <button className={`btn ${mode === 'login' ? '' : 'ghost'}`} onClick={() => setMode('login')}>Connexion</button>
          <button className={`btn ${mode === 'register' ? '' : 'ghost'}`} onClick={() => setMode('register')}>Inscription</button>
        </div>
        <form onSubmit={submit}>
          <input className="input" type="email" placeholder="Email" autoComplete="email" value={form.email} onChange={set('email')} required />
          {mode === 'register' && (
            <input className="input" placeholder="Pseudo (3 à 24 caractères)" autoComplete="username" value={form.username} onChange={set('username')} required />
          )}
          <input className="input" type="password" placeholder="Mot de passe (8 caractères minimum)"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} required />
          <button className="btn" type="submit" disabled={busy}>{busy ? 'Patientez…' : mode === 'register' ? 'Créer mon compte' : 'Me connecter'}</button>
        </form>
        <p className="muted" style={{ textAlign: 'center' }}>ou</p>
        <button className="btn ghost" onClick={piLogin} disabled={busy}>Se connecter avec Pi</button>
        {error && <p className="err">{error}</p>}
      </div>
      <p className="muted" style={{ textAlign: 'center' }}>Serveur : {server}</p>
    </div>
  );
}
