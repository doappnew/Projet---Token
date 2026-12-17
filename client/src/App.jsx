import React, { useCallback, useEffect, useState } from 'react';
import { api, readToken, saveToken } from './api.js';
import Auth from './components/Auth.jsx';
import { Splash, TermsGate, termsAccepted } from './components/Welcome.jsx';
import Game from './components/Game.jsx';
import Shell from './components/Shell.jsx';
import AquaHunt from './components/AquaHunt.jsx';
import MotoRush from './components/MotoRush.jsx';
import GameSelect from './pages/GameSelect.jsx';
import Home from './pages/Home.jsx';
import Wallet from './pages/Wallet.jsx';
import Rankings from './pages/Rankings.jsx';
import Rewards from './pages/Rewards.jsx';
import Missions from './pages/Missions.jsx';
import Profile from './pages/Profile.jsx';
import { Friends, Help, Settings } from './pages/Info.jsx';

export default function App() {
  const [server, setServer] = useState('vérification…');
  const [token, setToken] = useState(readToken());
  const [player, setPlayer] = useState(null);
  const [progress, setProgress] = useState(null);
  const [game, setGame] = useState(null);       // jeu choisi : null = page de choix, 'quiz' = ORQIVANA Quiz
  const [view, setView] = useState(null);         // 'wallet'
  const [openDaily, setOpenDaily] = useState(false);
  const [page, setPage] = useState('home');
  const [playing, setPlaying] = useState(null);   // { category, mode } ou { daily: true }
  const [focusCats, setFocusCats] = useState(0);
  const [bootError, setBootError] = useState('');
  const [stage, setStage] = useState('splash'); // splash → terms (une seule fois) → app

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
    setBootError('');
    api('/api/me', { token })
      .then((d) => setPlayer(d.player))
      .catch((e) => {
        if (e.status === 401 || e.status === 404) { saveToken(''); setToken(''); setBootError('Session expirée. Reconnecte-toi.'); }
        else setBootError(e.message);
      });
    refreshProgress();
  }, [token, refreshProgress]);

  const open = (data) => { saveToken(data.token); setToken(data.token); setPlayer(data.player); setPage('home'); };
  const logout = () => { saveToken(''); setToken(''); setPlayer(null); setProgress(null); setPlaying(null); setGame(null); setPage('home'); };
  const go = (id) => {
    if (id === 'games') { setGame(null); setPage('home'); window.scrollTo?.(0, 0); return; }
    if (id === 'wallet') { setGame(null); setView('wallet'); window.scrollTo?.(0, 0); return; }
    if (id === 'play') { setPage('home'); setFocusCats((n) => n + 1); return; }
    setPage(id);
    window.scrollTo?.(0, 0);
  };

  if (stage === 'splash') return <Splash onDone={() => setStage(termsAccepted() ? 'app' : 'terms')} />;
  if (stage === 'terms') return <TermsGate onAccept={() => setStage('app')} />;
  if (!token) return <Auth onOpen={open} server={server} />;
  if (!player) {
    return (
      <div className="game-shell"><p className="state" role="status">{bootError || 'Connexion…'}</p>
        {bootError && <button className="ghost-btn" onClick={logout}>Retour à la connexion</button>}</div>
    );
  }

  if (!game && view === 'wallet') return <Wallet token={token} onExit={() => setView(null)} />;
  if (!game) return <GameSelect player={player} progress={progress} onChoose={(id, ch) => { setOpenDaily(id === 'moto' && !!ch); setGame(id); setPage('home'); }} onWallet={() => setView('wallet')} onLogout={logout} />;

  if (game === 'moto') return <MotoRush token={token} openDaily={openDaily} onExit={() => { setGame(null); setOpenDaily(false); }} />;

  if (game === 'aqua') return <AquaHunt token={token} onExit={() => setGame(null)} onProgress={refreshProgress} />;

  if (playing) {
    return (
      <Game
        key={playing.daily ? 'daily' : `${playing.category}-${playing.mode}`}
        token={token}
        category={playing.category}
        mode={playing.mode}
        daily={playing.daily}
        onFinished={refreshProgress}
        onExit={() => { setPlaying(null); refreshProgress(); }}
      />
    );
  }

  const pages = {
    home: <Home token={token} progress={progress} go={go} scrollToCategories={focusCats}
      onPlay={(category, mode) => setPlaying({ category, mode })} onDaily={() => setPlaying({ daily: true })} />,
    rankings: <Rankings token={token} />,
    rewards: <Rewards token={token} />,
    missions: <Missions token={token} />,
    profile: <Profile token={token} player={player} progress={progress} />,
    friends: <Friends />,
    help: <Help />,
    settings: <Settings token={token} player={player} setPlayer={setPlayer} onLogout={logout} onSwitchGame={() => go('games')} />,
  };
  return <Shell page={page} go={go} player={player} progress={progress}>{pages[page] || pages.home}</Shell>;
}
