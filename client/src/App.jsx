import React, { useCallback, useEffect, useState } from 'react';
import { api, readToken, saveToken } from './api.js';
import Auth from './components/Auth.jsx';
import Hub from './components/Hub.jsx';
import Game from './components/Game.jsx';
import Orientation from './components/Orientation.jsx';

export default function App() {
  return <Orientation><Main /></Orientation>;
}

function Main() {
  const [server, setServer] = useState('vérification…');
  const [token, setToken] = useState(readToken());
  const [player, setPlayer] = useState(null);
  const [progress, setProgress] = useState(null);
  const [playing, setPlaying] = useState(null);

  useEffect(() => {
    if (window.Pi) { try { window.Pi.init({ version: '2.0' }); } catch (e) { console.log('Pi.init', e); } }
    fetch('/api/health').then((r) => r.json()).then((d) => setServer(d.ok ? 'actif' : 'problème')).catch(() => setServer('injoignable'));
  }, []);

  const refreshProgress = useCallback(() => {
    if (!token) return;
    api('/api/game/progress', { token }).then(setProgress).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token) return;
    api('/api/me', { token }).then((d) => setPlayer(d.player)).catch(() => { saveToken(''); setToken(''); });
    refreshProgress();
  }, [token, refreshProgress]);

  const open = (data) => { saveToken(data.token); setToken(data.token); setPlayer(data.player); };
  const logout = () => { saveToken(''); setToken(''); setPlayer(null); setProgress(null); setPlaying(null); };

  if (!token || !player) return <Auth onOpen={open} server={server} />;
  if (playing) {
    return (
      <Game
        token={token}
        category={playing.category}
        mode={playing.mode}
        key={`${playing.category}-${playing.mode}`}
        onFinished={refreshProgress}
        onExit={() => { setPlaying(null); refreshProgress(); }}
      />
    );
  }
  return <Hub token={token} player={player} setPlayer={setPlayer} progress={progress} onPlay={(category, mode) => setPlaying({ category, mode })} onLogout={logout} />;
}
