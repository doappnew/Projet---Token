import { getLang, useLang } from './i18n.js';
import React, { useCallback, useEffect, useState } from 'react';
import { api, readToken, saveToken, errText } from './api.js';
import Auth from './components/Auth.jsx';
import { Splash, TermsGate, termsAccepted } from './components/Welcome.jsx';
import Game from './components/Game.jsx';
import Shell from './components/Shell.jsx';
import HelpChat from './components/HelpChat.jsx';
import AquaHunt from './components/AquaHunt.jsx';
import MotoRush from './components/MotoRush.jsx';
import GameSelect from './pages/GameSelect.jsx';
import Home from './pages/Home.jsx';
import Wallet from './pages/Wallet.jsx';
import GameHome from './pages/GameHome.jsx';
import Admin from './pages/Admin.jsx';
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [inGame, setInGame] = useState(false);   // Moto/Aqua : true = partie en cours, false = espace du jeu
  const [page, setPage] = useState('home');
  const [playing, setPlaying] = useState(null);   // { category, mode } ou { daily: true }
  const [focusCats, setFocusCats] = useState(0);
  const [focusShop, setFocusShop] = useState(0);
  const [bootError, setBootError] = useState('');
  const [showLogin, setShowLogin] = useState(false); // vitrine marketing d'abord, connexion Pi ensuite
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
        if (e.status === 401 || e.status === 404) { saveToken(''); setToken(''); setBootError(errText('unauthorized')); }
        else setBootError(e.message);
      });
    refreshProgress();
    api('/api/admin/me', { token }).then((d) => setIsAdmin(!!d.admin)).catch(() => setIsAdmin(false));
  }, [token, refreshProgress]);

  const open = (data) => { saveToken(data.token); setToken(data.token); setPlayer(data.player); setPage('home'); };
  const logout = () => { saveToken(''); setToken(''); setPlayer(null); setProgress(null); setPlaying(null); setGame(null); setPage('home'); setShowLogin(false); };
  const go = (id) => {
    if (id === 'games') { setGame(null); setInGame(false); setOpenDaily(false); setPage('home'); window.scrollTo?.(0, 0); return; }
    if (id === 'wallet' && (game === 'moto' || game === 'aqua')) { setPage('rewards'); window.scrollTo?.(0, 0); return; }
    if (id === 'wallet') { setGame(null); setView('wallet'); window.scrollTo?.(0, 0); return; }
    if (id === 'play' && (game === 'moto' || game === 'aqua')) { setOpenDaily(false); setInGame(true); return; }
    if (id === 'play') { setPage('home'); setFocusCats((n) => n + 1); return; }
    setPage(id);
    window.scrollTo?.(0, 0);
  };

  if (stage === 'splash') return <Splash onDone={() => setStage(termsAccepted() ? 'app' : 'terms')} />;
  if (stage === 'terms') return <TermsGate onAccept={() => setStage('app')} />;
  if (!token && !showLogin) return <GameSelect guest onStart={() => setShowLogin(true)} onChoose={() => setShowLogin(true)} />;
  if (!token) return <Auth onOpen={open} server={server} />;
  if (!player) {
    return (
      <div className="game-shell"><p className="state" role="status">{bootError || (getLang() === 'en' ? 'Connecting…' : 'Connexion…')}</p>
        {bootError && <button className="ghost-btn" onClick={logout}>{getLang() === 'en' ? 'Back to sign-in' : 'Retour à la connexion'}</button>}</div>
    );
  }

  const help = <HelpChat token={token} inGame={!!playing} />;
  if (!game && view === 'admin' && isAdmin) return <Admin token={token} onExit={() => setView(null)} />;
  if (!game && view === 'wallet') return <><Wallet token={token} onExit={() => setView(null)} />{help}</>;
  if (!game) return <><GameSelect player={player} progress={progress} onChoose={(id, ch) => { setOpenDaily(id === 'moto' && !!ch); setGame(id); setPage('home'); }} onWallet={() => setView('wallet')} onAdmin={isAdmin ? () => setView('admin') : undefined} onProfile={(id) => { setGame(id); setPage('profile'); }} />{help}</>;

  if (game === 'moto' || game === 'aqua') {
    if (inGame) {
      const back = () => { setInGame(false); setOpenDaily(false); };
      return game === 'moto' ? <MotoRush token={token} openDaily={openDaily} onExit={back} /> : <AquaHunt token={token} onExit={back} onProgress={refreshProgress} />;
    }
    const gp = {
      home: <GameHome game={game} token={token} view="home" onPlay={() => { setOpenDaily(false); setInGame(true); }} onDaily={() => { setOpenDaily(game === 'moto'); setInGame(true); }} />,
      missions: <GameHome game={game} token={token} view="missions" onPlay={() => setInGame(true)} onDaily={() => { setOpenDaily(game === 'moto'); setInGame(true); }} />,
      rewards: <Wallet token={token} embedded onExit={() => {}} />,
      profile: <Profile token={token} player={player} progress={progress} onLogout={logout} />,
      friends: <Friends />, help: <Help />, rankings: <Rankings token={token} />,
      settings: <Settings token={token} player={player} setPlayer={setPlayer} onLogout={logout} onSwitchGame={() => go('games')} onHelp={() => go('help')} />,
    };
    return <><Shell page={page} go={go} player={player} progress={progress}>{gp[page] || gp.home}</Shell>{help}</>;
  }

  if (playing) {
    return (
      <>
      <Game
        key={playing.daily ? 'daily' : `${playing.category}-${playing.mode}`}
        token={token}
        category={playing.category}
        mode={playing.mode}
        daily={playing.daily}
        level={playing.level}
        onFinished={refreshProgress}
        onRecharge={() => { setPlaying(null); setPage('home'); setFocusShop((n) => n + 1); }}
        onExit={() => { setPlaying(null); refreshProgress(); }}
      />
      {help}
      </>
    );
  }

  const pages = {
    home: <Home token={token} progress={progress} go={go} scrollToCategories={focusCats} scrollToShop={focusShop}
      onPlay={(category, mode) => setPlaying({ category, mode })} onDaily={(level) => setPlaying({ daily: true, level: typeof level === 'string' ? level : undefined })} />,
    rankings: <Rankings token={token} />,
    rewards: <Rewards token={token} />,
    missions: <Missions token={token} />,
    profile: <Profile token={token} player={player} progress={progress} onLogout={logout} />,
    friends: <Friends />,
    help: <Help />,
    settings: <Settings token={token} player={player} setPlayer={setPlayer} onLogout={logout} onSwitchGame={() => go('games')} onHelp={() => go('help')} />,
  };
  return <><Shell page={page} go={go} player={player} progress={progress}>{pages[page] || pages.home}</Shell>{help}</>;
}
