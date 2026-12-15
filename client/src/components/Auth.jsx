import React, { useState } from 'react';
import { api } from '../api.js';
import { APP_NAME, APP_TAGLINE } from '../brand.js';
import { Img } from './ui.jsx';

export async function piAccessToken() {
  if (!window.Pi) throw new Error('Ouvrez cette app dans le Pi Browser pour utiliser Pi.');
  const auth = await window.Pi.authenticate(['username', 'payments'], (p) => {
    console.log('Paiement incomplet trouvé', p?.identifier);
  });
  return auth.accessToken;
}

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
    <div className="auth-page">
      <div className="auth-art"><Img name="mascotte-orqivana" alt="Mascotte officielle ORQIVANA" width={416} height={415} /></div>
      <div className="auth-card panel">
        <h1 className="wordmark">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <div className="tab-row" role="tablist">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'selected' : ''} onClick={() => setMode('login')}>Connexion</button>
          <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'selected' : ''} onClick={() => setMode('register')}>Inscription</button>
        </div>
        <form onSubmit={submit}>
          <label className="field">Email<input className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></label>
          {mode === 'register' && (
            <label className="field">Pseudo (3 à 24 caractères)<input className="input" autoComplete="username" value={form.username} onChange={set('username')} required /></label>
          )}
          <label className="field">Mot de passe (8 caractères minimum)
            <input className="input" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} required />
          </label>
          <button className="gold-btn wide" type="submit" disabled={busy}>{busy ? 'Patientez…' : mode === 'register' ? 'Créer mon compte' : 'Me connecter'}</button>
        </form>
        <p className="muted-text center">ou</p>
        <button className="ghost-btn wide" onClick={piLogin} disabled={busy}>Se connecter avec Pi</button>
        {error && <p className="err" role="alert">{error}</p>}
        <p className="muted-text center">Serveur : {server}</p>
      </div>
    </div>
  );
}
