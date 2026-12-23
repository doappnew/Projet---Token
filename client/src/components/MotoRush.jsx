import ChestScene from './ChestScene.jsx';
import DailyBoard from './DailyBoard.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TICK, LEVELS, START_LIVES, createSim, step, summary } from '../../../shared/motoSim.js';
import { api } from '../api.js';
import { createMotoAudio } from './moto3d/audio.js';
import { moodForLevel } from './moto3d/mood.js';

// Moto Rush 3D : ◀ ▶ ou inclinaison pour diriger, ACCÉLÉRER, FREIN, BOOST.
// Aucune pièce sur la route : le jeton de victoire n'apparaît qu'à l'arrivée (visuel seulement).
const SAVE_KEY = 'orq_moto_v1', PREF_KEY = 'orq_moto_prefs';
const loadSave = () => { try { return { unlocked: 1, best: {}, ...(JSON.parse(localStorage.getItem(SAVE_KEY)) || {}) }; } catch { return { unlocked: 1, best: {} }; } };
const writeSave = (s) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignoré */ } };
const loadPrefs = () => { try { return { sens: 1, mute: false, ...(JSON.parse(localStorage.getItem(PREF_KEY)) || {}) }; } catch { return { sens: 1, mute: false }; } };
const writePrefs = (p) => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch { /* ignoré */ } };
const newSeed = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return (Date.now() ^ 0x5bd1e995) >>> 0; } };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const MOOD_ICON = { morning: '☀️', sunset: '🌇', night: '🌙' };

export default function MotoRush({ onExit, token, openDaily }) {
  const canvasRef = useRef(null), world = useRef(null), audio = useRef(null);
  const g = useRef({ sim: null, demo: null, inputs: [], pending: null, cmd: { s: 0, g: false, b: false, k: false }, btn: { L: false, R: false, G: false, B: false, K: false }, keys: {}, gamma: 0, base: 0, tilt: false, acc: 0, last: 0, hit: 0, done: false, endT: 0, coast: 0, screen: 'menu', level: 1, sens: 1, shown: false });
  const hud = useRef({});
  const [screen, setScreenState] = useState('menu'); // menu | count | playing | paused | chest | result
  const [level, setLevel] = useState(1);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState(null);
  const [save, setSave] = useState(loadSave);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [tiltOn, setTiltOn] = useState(false);
  const [dailyInfo, setDailyInfo] = useState(null); // état de la course du jour (serveur)
  const [dailyRes, setDailyRes] = useState(null);   // résultat validé par le serveur
  const [dailyErr, setDailyErr] = useState('');
  const [isDaily, setIsDaily] = useState(false);
  const [gl, setGl] = useState('loading'); // loading | ok | none
  const [sensorMsg, setSensorMsg] = useState('Si le capteur n’est pas autorisé, les boutons ◀ ▶ restent actifs.');
  const setScreen = useCallback((s) => { const v = typeof s === 'function' ? s(g.current.screen) : s; g.current.screen = v; setScreenState(v); }, []);
  useEffect(() => { g.current.sens = prefs.sens; writePrefs(prefs); if (audio.current) audio.current.setMuted(prefs.mute); }, [prefs]);

  const releaseAll = useCallback(() => { const s = g.current; s.btn = { L: false, R: false, G: false, B: false, K: false }; s.keys = {}; }, []);

  const start = useCallback((lv, opts) => {
    const s = g.current; releaseAll();
    if (!audio.current) { audio.current = createMotoAudio(); audio.current.setMuted(loadPrefs().mute); }
    audio.current.start();
    s.runId = opts?.runId || null; s.sim = createSim({ seed: opts ? opts.seed : newSeed(), level: lv }); s.inputs = []; s.pending = null; s.cmd = { s: 0, g: false, b: false, k: false }; s.acc = 0; s.last = 0; s.hit = 0; s.done = false; s.coast = 0; s.endT = 0; s.level = lv;
    world.current?.setMood(moodForLevel(lv));
    setLevel(lv); setResult(null); setDailyRes(null); setIsDaily(!!opts); setCount(3); setScreen('count');
  }, [releaseAll, setScreen]);

  useEffect(() => { // compte à rebours ; l'inclinaison de départ sert de point neutre
    if (screen !== 'count') return undefined;
    let n = 3; setCount(3);
    const id = setInterval(() => { n -= 1; if (n <= 0) { clearInterval(id); g.current.base = g.current.gamma; setScreen('playing'); } else setCount(n); }, 700);
    return () => clearInterval(id);
  }, [screen, setScreen]);

  useEffect(() => { g.current.token = token; }, [token]);
  const loadDaily = useCallback(() => {
    if (!token) return;
    setDailyErr(''); api('/api/challenges/moto/today', { token }).then(setDailyInfo).catch((e) => setDailyErr(e.message || 'Défi indisponible'));
  }, [token]);
  useEffect(() => { if (screen === 'menu') loadDaily(); }, [screen, loadDaily]);
  const startDaily = useCallback(async (lv) => {
    setDailyErr('');
    try { const r = await api('/api/challenges/moto/start', { method: 'POST', token, body: typeof lv === 'number' ? { level: lv } : {} }); start(r.level, { seed: r.seed, runId: r.runId }); }
    catch (e) { setDailyErr(e.message || 'Impossible de lancer la course du jour'); loadDaily(); }
  }, [token, start, loadDaily]);
  const autoRef = useRef(false);
  useEffect(() => { if (openDaily && !autoRef.current && gl === 'ok' && token) { autoRef.current = true; startDaily(); } }, [openDaily, gl, token, startDaily]);

  const enableTilt = useCallback(async () => {
    try {
      if (typeof DeviceOrientationEvent === 'undefined') throw new Error('absent');
      if (typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') throw new Error('refusé'); }
      if (!g.current.listening) { window.addEventListener('deviceorientation', (e) => { if (e.gamma !== null && e.gamma !== undefined) g.current.gamma = e.gamma; }, { passive: true }); g.current.listening = true; }
      g.current.tilt = true; g.current.base = g.current.gamma; setTiltOn(true);
      setSensorMsg('Capteur activé : incline le téléphone doucement. Règle la sensibilité ci-dessous.');
    } catch { g.current.tilt = false; setTiltOn(false); setSensorMsg('Capteur non disponible ou refusé. Les boutons ◀ ▶ restent actifs.'); }
  }, []);

  // clavier + pause automatique si l'application passe en arrière-plan
  useEffect(() => {
    const map = { ArrowLeft: 'L', a: 'L', q: 'L', ArrowRight: 'R', d: 'R', ArrowUp: 'G', w: 'G', z: 'G', ' ': 'G', ArrowDown: 'B', s: 'B', Shift: 'K', b: 'K' };
    const onKey = (e) => { const m = map[e.key]; if (m) { e.preventDefault(); g.current.keys[m] = e.type === 'keydown'; } if (e.type === 'keydown' && e.key === 'Escape') setScreen((sc) => (sc === 'playing' ? 'paused' : sc === 'paused' ? 'playing' : sc)); };
    const onHide = () => setScreen((sc) => (sc === 'playing' ? 'paused' : sc));
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); document.addEventListener('visibilitychange', onHide);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', onHide); };
  }, [setScreen]);
  useEffect(() => { if (screen !== 'playing') releaseAll(); }, [screen, releaseAll]);
  useEffect(() => () => { audio.current?.dispose(); }, []);

  // monde 3D + boucle de jeu (une seule fois)
  useEffect(() => {
    const canvas = canvasRef.current; let raf = 0, dead = false, ro;
    const s = g.current;
    (async () => {
      try {
        const { createWorld } = await import('./moto3d/scene.js');
        const w = await createWorld(canvas, { level: 1, glbUrl: '/assets/moto/bike.glb' });
        if (dead) { w.dispose(); return; }
        world.current = w; w.setMood('sunset'); setGl('ok');
        const fit = () => w.resize(canvas.clientWidth || 360, canvas.clientHeight || 640); fit(); ro = new ResizeObserver(fit); ro.observe(canvas);
        s.demo = createSim({ seed: 7, level: 3 });
        const t0 = performance.now();
        const frame = (ts) => {
          raf = requestAnimationFrame(frame); const t = (ts - t0) / 1000, sc = s.screen, sim = s.sim;
          const A = audio.current;
          if (!sim || sc === 'menu') { w.draw(s.demo, t, t * 22); try { A?.update({ playing: false }); } catch { /* ignoré */ } return; }
          let extra = 0;
          if (sc === 'playing' && sim.status === 'playing') {
            const b = s.btn, k = s.keys;
            let raw = ((b.R || k.R) ? 1 : 0) - ((b.L || k.L) ? 1 : 0);
            if (s.tilt) { const tv = (s.gamma - s.base) / (22 / s.sens); raw += Math.abs(tv) < 0.06 ? 0 : tv; }
            const cmd = { s: Math.round(clamp(raw, -1, 1) * 20), g: !!(b.G || k.G), b: !!(b.B || k.B), k: !!(b.K || k.K) };
            const diff = {}; for (const key of ['s', 'g', 'b', 'k']) if (cmd[key] !== s.cmd[key]) diff[key] = cmd[key];
            if (Object.keys(diff).length) { s.pending = { ...(s.pending || {}), ...diff }; s.cmd = cmd; }
            const dt = Math.min(0.1, (ts - (s.last || ts)) / 1000); s.last = ts; s.acc += dt; let n = 0;
            while (s.acc >= TICK && n < 6 && sim.status === 'playing') {
              if (s.pending) s.inputs.push({ t: sim.tick, ...s.pending });
              step(sim, s.pending || undefined); s.pending = null; s.acc -= TICK; n += 1;
              for (const ev of sim.events) { if (ev.type === 'hit') { s.hit = 0.5; A?.hit(); } else if (ev.type === 'oil') A?.oil(); }
              sim.events.length = 0;
            }
            if (n === 6) s.acc = 0;
            s.hit = Math.max(0, s.hit - dt);
          } else s.last = ts;
          if (sim.status !== 'playing') { // la moto continue un instant après l'arrivée ou le choc final
            if (!s.endT) { s.endT = ts; if (sim.status === 'won') A?.win(); else A?.lose(); }
            const el = (ts - s.endT) / 1000; extra = sim.status === 'won' ? Math.min(el, 1.6) * (sim.kmh / 3.6) * (1 - Math.min(el, 1.6) / 3.2) : 0;
            if (!s.done && el > (sim.status === 'won' ? 1.5 : 0.9)) {
              s.done = true; const r = summary(sim); setResult(r); setScreen(r.won ? 'chest' : 'result');
              if (s.runId) { const id = s.runId; s.runId = null; api(`/api/challenges/moto/${id}/finish`, { method: 'POST', token: s.token, body: { inputs: s.inputs } }).then(setDailyRes).catch((e) => setDailyRes({ error: e.message || 'erreur' })); }
              setSave((old) => { const best = { ...old.best }; const lv = s.level, bb = best[lv] || { dist: 0, stars: 0 }; best[lv] = { dist: Math.max(bb.dist, r.distance), stars: Math.max(bb.stars, r.stars) }; const unlocked = r.won ? Math.max(old.unlocked, Math.min(LEVELS.length, lv + 1)) : old.unlocked; const ns = { unlocked, best }; writeSave(ns); return ns; });
            }
          }
          w.draw(sim, t, extra);
          try { A?.update({ kmh: sim.kmh, vmax: sim.cfg.vmax, gas: sim.gas, brake: sim.brake, boosting: sim.boosting, playing: sc === 'playing' && sim.status === 'playing' }); } catch { /* le son ne doit jamais bloquer le jeu */ }
          const H = hud.current; if (H.speed) {
            const sp = String(Math.round(sim.kmh)), ds = String(Math.min(sim.cfg.goal, Math.floor(sim.z)));
            if (H.speed.textContent !== sp) H.speed.textContent = sp; if (H.dist.textContent !== ds) H.dist.textContent = ds;
            H.prog.style.width = `${Math.min(100, (sim.z / sim.cfg.goal) * 100)}%`; H.energy.style.width = `${sim.energy * 100}%`;
            H.energy.classList.toggle('low', sim.energy < 0.2); H.flash.style.opacity = String(Math.min(0.4, s.hit)); H.fx.style.opacity = sim.boosting ? '1' : '0';
            for (let i = 0; i < START_LIVES; i++) H.lives[i].classList.toggle('off', i >= sim.lives);
          }
        };
        raf = requestAnimationFrame(frame);
      } catch (e) { console.warn('Moto Rush 3D indisponible', e); if (!dead) setGl('none'); }
    })();
    return () => { dead = true; cancelAnimationFrame(raf); ro?.disconnect(); world.current?.dispose(); world.current = null; };
  }, [setScreen]);

  const hold = (key) => ({
    onPointerDown: (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* facultatif */ } g.current.btn[key] = true; e.currentTarget.classList.add('pressed'); },
    onPointerUp: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onPointerCancel: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onLostPointerCapture: (e) => { g.current.btn[key] = false; e.currentTarget.classList.remove('pressed'); },
    onContextMenu: (e) => e.preventDefault(),
  });
  const toggleMute = () => setPrefs((p) => ({ ...p, mute: !p.mute }));
  const driving = screen === 'playing' || screen === 'paused' || screen === 'count';
  const mood = moodForLevel(level);

  return (
    <div className="mr-wrap">
      <div className="mr-stage">
        <canvas ref={canvasRef} className="mr-canvas" aria-label="Zone de jeu Moto Rush" />
        {gl === 'loading' && <div className="mr-overlay small"><h2>Chargement de la route…</h2></div>}
        {gl === 'none' && (
          <div className="mr-overlay small"><h2>3D indisponible</h2><p>Ton appareil ou ton navigateur ne peut pas afficher la 3D (WebGL). Mets à jour ton navigateur ou essaie sur un autre appareil.</p><button className="ghost-btn wide" onClick={onExit}>← Retour aux jeux</button></div>
        )}
        <div className="mr-flash" ref={(el) => { hud.current.flash = el; }} />
        <div className="mr-boostfx" ref={(el) => { hud.current.fx = el; }} />
        {driving && (
          <>
            <div className="mr-hud">
              <div className="mr-lives" aria-label="Vies">{Array.from({ length: START_LIVES }, (_, i) => <i key={i} ref={(el) => { (hud.current.lives = hud.current.lives || [])[i] = el; }}>♥</i>)}</div>
              <div className="mr-dist"><b ref={(el) => { hud.current.dist = el; }}>0</b><small> / {LEVELS[level - 1].goal} m</small></div>
              <div className="mr-speed"><b ref={(el) => { hud.current.speed = el; }}>0</b><small> km/h</small></div>
              <div className="mr-bar"><i ref={(el) => { hud.current.prog = el; }} /><span>🏁</span></div>
              <div className="mr-bar boost"><i ref={(el) => { hud.current.energy = el; }} /><em>BOOST</em></div>
            </div>
            <div className="mr-side">
              <button className="mr-icon" onClick={() => setScreen(screen === 'paused' ? 'playing' : 'paused')} aria-label={screen === 'paused' ? 'Reprendre' : 'Pause'}>{screen === 'paused' ? '▶' : 'Ⅱ'}</button>
              <button className="mr-icon" onClick={toggleMute} aria-label={prefs.mute ? 'Activer le son' : 'Couper le son'}>{prefs.mute ? '🔇' : '🔊'}</button>
            </div>
            <div className="mr-controls" aria-label="Commandes de conduite">
              <div className="mr-steer">
                <button className="mr-btn steer" aria-label="Gauche" {...hold('L')}>◀</button>
                <button className="mr-btn steer" aria-label="Droite" {...hold('R')}>▶</button>
              </div>
              <div className="mr-pedals">
                <button className="mr-btn brake" aria-label="Frein" {...hold('B')}><span>▰</span><b>FREIN</b></button>
                <button className="mr-btn boost" aria-label="Boost" {...hold('K')}><span>🔥</span><b>BOOST</b></button>
                <button className="mr-btn gas" aria-label="Accélérer" {...hold('G')}><span>⚡</span><b>ACCÉLÉRER</b></button>
              </div>
            </div>
          </>
        )}
        {screen === 'count' && <div className="mr-count" aria-live="assertive">{count}</div>}
        {screen === 'menu' && gl === 'ok' && (
          <div className="mr-overlay">
            <h2><img className="mr-logo" src="/assets/moto/logo.webp" alt="Moto Rush" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> <small>bêta</small></h2>
            <p className="muted">Double les véhicules, évite les obstacles et atteins la ligne d’arrivée.</p>
            <ul className="mr-rules">
              <li>Incline ton téléphone ou utilise ◀ ▶ pour diriger.</li>
              <li><b>ACCÉLÉRER</b>, <b>FREIN</b>, et <b>BOOST</b> (réserve limitée, elle se recharge).</li>
              <li><b>Aucune pièce sur la route.</b> Le jeton de victoire n’apparaît qu’à l’arrivée.</li>
            </ul>
            {token && (
              <div className="mr-daily">
                <b>🔥 Course du jour</b>
                <span>{dailyInfo ? `Niveau ${dailyInfo.level} · même parcours pour tous · essais ${dailyInfo.attemptsUsed}/${dailyInfo.attemptsMax}${dailyInfo.bestTicks ? ` · meilleur ${(dailyInfo.bestTicks / 60).toFixed(1)} s` : ''}` : 'Chargement…'}</span>
                {dailyInfo && dailyInfo.sessionQiva > 0 && <small className="mr-note">{dailyInfo.sessionOpen ? `Session en cours : ${dailyInfo.sessionFails}/${dailyInfo.sessionFailsMax} échecs. Tu continues sans payer jusqu’au ${dailyInfo.sessionFailsMax}e échec.` : `Course de ${dailyInfo.sessionQiva} QIVA, pris sur ton solde. Tu peux échouer ${dailyInfo.sessionFailsMax - 1} fois et continuer ; au ${dailyInfo.sessionFailsMax}e échec la session est terminée, et il faut en lancer une nouvelle.`}</small>}
                <button className="gold-btn wide" disabled={!dailyInfo || dailyInfo.attemptsUsed >= dailyInfo.attemptsMax} onClick={() => startDaily()}>{dailyInfo && dailyInfo.sessionQiva > 0 && !dailyInfo.sessionOpen ? `Courir · ${dailyInfo.sessionQiva} QIVA ▶` : 'Courir le défi du jour ▶'}</button>
                {dailyErr && <small className="mr-note" role="alert">{dailyErr}</small>}
                <DailyBoard token={token} refreshKey={dailyInfo?.attemptsUsed} />
              </div>
            )}
            <div className="mr-levels">
              {LEVELS.map((l, i) => {
                const n = i + 1, ok = n <= save.unlocked, b = save.best[n];
                return (
                  <button key={l.name} className={`mr-level${ok ? '' : ' off'}`} disabled={!ok} onClick={() => (token && dailyInfo?.courses ? startDaily(n) : start(n))}>
                    <b>{ok ? MOOD_ICON[moodForLevel(n)] : '🔒'}</b><span>{n}. {l.name}<small>{l.goal} m{dailyInfo?.courses?.[i] ? ` · ${dailyInfo.courses[i].open ? `session en cours ${dailyInfo.courses[i].fails}/${dailyInfo.sessionFailsMax}` : `${dailyInfo.courses[i].price} QIVA`}${dailyInfo.courses[i].daily ? ' · classée' : ''}` : ''}{b ? ` · ${'★'.repeat(b.stars)}${'☆'.repeat(3 - b.stars)}` : ''}</small></span>
                  </button>
                );
              })}
            </div>
            <button className="ghost-btn wide" onClick={enableTilt}>{tiltOn ? '✓ Capteur de mouvement activé' : 'ACTIVER LE CAPTEUR DE MOUVEMENT'}</button>
            <label className="mr-sens">Sensibilité de l’inclinaison <b>{prefs.sens.toFixed(1)}</b>
              <input type="range" min="0.6" max="1.8" step="0.1" value={prefs.sens} onChange={(e) => setPrefs((p) => ({ ...p, sens: Number(e.target.value) }))} />
            </label>
            <p className="mr-note">{sensorMsg}</p>
            <div className="mr-row">
              <button className="ghost-btn" onClick={toggleMute}>{prefs.mute ? '🔇 Son coupé' : '🔊 Son activé'}</button>
              <button className="ghost-btn" onClick={onExit}>← Retour</button>
            </div>
            <p className="mr-note">Sons synthétisés (moteur, vent, freins) : ce ne sont pas des enregistrements.</p>
          </div>
        )}
        {screen === 'paused' && (
          <div className="mr-overlay small">
            <h2>Pause</h2>
            <button className="gold-btn wide" onClick={() => setScreen('playing')}>Reprendre</button>
            {tiltOn && <button className="ghost-btn wide" onClick={() => { g.current.base = g.current.gamma; }}>Recalibrer l’inclinaison</button>}
            <button className="ghost-btn wide" onClick={() => start(level)}>Recommencer</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>Niveaux</button>
          </div>
        )}
        {screen === 'chest' && result && <ChestScene stars={result.stars} daily={isDaily} onDone={() => setScreen('result')} />}
        {screen === 'result' && result && (
          <div className="mr-overlay small">
            {result.won ? (
              <>
                <div className="mr-token" aria-hidden="true">★</div>
                <h2>Destination atteinte !</h2>
                <p className="mr-stars" aria-label={`${result.stars} étoiles sur 3`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</p>
                <p><b>Jeton de victoire</b> obtenu à l’arrivée. {result.hits === 0 ? 'Sans aucune collision !' : `${result.hits} collision${result.hits > 1 ? 's' : ''}.`}</p>
                {dailyRes ? (dailyRes.error ? <p className="mr-note">Score non enregistré : {dailyRes.error}</p>
                  : dailyRes.rejected ? <p className="mr-note">Course non validée par le serveur (temps ou jour invalide).</p>
                  : !dailyRes.won && dailyRes.sessionLost ? <p className="mr-note">Session terminée : {dailyRes.sessionFailsMax} échecs. Pour continuer, lance une nouvelle session de course.</p>
                  : !dailyRes.won && dailyRes.sessionFailsMax && dailyRes.sessionFails === dailyRes.sessionFailsMax - 1 ? <p className="mr-note">Attention : encore un échec et ta session est terminée. Tu peux continuer.</p>
                  : <p className="mr-note">Temps validé : <b>{(dailyRes.ticks / 60).toFixed(1)} s</b>{dailyRes.bestTicks ? ` · meilleur du jour ${(dailyRes.bestTicks / 60).toFixed(1)} s` : ''}. Le lot QIVA du jour est partagé après minuit UTC, dans « Mon portefeuille ».</p>)
                  : <p className="mr-note">Entraînement : récompense visuelle uniquement. Seule la « Course du jour » compte pour le lot.</p>}
              </>
            ) : (
              <>
                <h2>💥 Course terminée</h2>
                <p>Plus de vies après {result.distance} m sur {result.goal} m. Réessaie pour atteindre l’arrivée.</p>{isDaily && <p className="mr-note">Course du jour non terminée : cet essai est compté, il t’en reste dans le menu.</p>}
              </>
            )}
            {result.won && level < LEVELS.length && <button className="gold-btn wide" onClick={() => start(level + 1)}>Niveau suivant →</button>}
            <button className={result.won ? 'ghost-btn wide' : 'gold-btn wide'} onClick={() => start(level)}>{result.won ? 'Rejouer' : 'Recommencer'}</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>Niveaux</button>
          </div>
        )}
      </div>
      <span hidden data-mood={mood} />
    </div>
  );
}
