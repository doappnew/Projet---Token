import ChestScene from './ChestScene.jsx';
import { T } from '../gameText.js';
import { useLang } from '../i18n.js';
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
const LV_EN = { 'Corniche du matin': 'Morning coast road', 'Route des palmiers': 'Palm road', 'Crépuscule sur la côte': 'Coastal dusk', 'Autoroute du soir': 'Evening highway', 'Défi de la nuit': 'Night challenge' };
const MOOD_ICON = { morning: '☀️', sunset: '🌇', night: '🌙' };

export default function MotoRush({ onExit, token, openDaily }) {
  useLang();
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
  const [sensorMsg, setSensorMsg] = useState(() => T('Si le capteur n’est pas autorisé, les boutons ◀ ▶ restent actifs.', 'If the sensor is not allowed, the ◀ ▶ buttons stay active.'));
  const setScreen = useCallback((s) => { const v = typeof s === 'function' ? s(g.current.screen) : s; g.current.screen = v; setScreenState(v); }, []);
  useEffect(() => { g.current.sens = prefs.sens; writePrefs(prefs); if (audio.current) audio.current.setMuted(prefs.mute); }, [prefs]);

  const releaseAll = useCallback(() => { const s = g.current; s.btn = { L: false, R: false, G: false, B: false, K: false }; s.keys = {}; }, []);

  const start = useCallback((lv, opts) => {
    const s = g.current; releaseAll();
    if (!audio.current) { audio.current = createMotoAudio(); audio.current.setMuted(loadPrefs().mute); }
    audio.current.start();
    s.runId = opts?.runId || null; s.sim = createSim({ seed: opts ? opts.seed : newSeed(), level: lv }); s.inputs = []; s.pending = null; s.cmd = { s: 0, g: false, b: false, k: false }; s.acc = 0; s.last = 0; s.hit = 0; s.done = false; s.coast = 0; s.endT = 0; s.level = lv;
    world.current?.setCourse(lv);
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
    setDailyErr(''); api('/api/challenges/moto/today', { token }).then(setDailyInfo).catch((e) => setDailyErr(e.message || T('Défi indisponible', 'Challenge unavailable')));
  }, [token]);
  useEffect(() => { if (screen === 'menu') loadDaily(); }, [screen, loadDaily]);
  const startDaily = useCallback(async (lv) => {
    setDailyErr('');
    try { const r = await api('/api/challenges/moto/start', { method: 'POST', token, body: typeof lv === 'number' ? { level: lv } : {} }); start(r.level, { seed: r.seed, runId: r.runId }); }
    catch (e) { setDailyErr(e.message || T('Impossible de lancer la course du jour', 'Could not start today’s race')); loadDaily(); }
  }, [token, start, loadDaily]);
  const autoRef = useRef(false);
  useEffect(() => { if (openDaily && !autoRef.current && gl === 'ok' && token) { autoRef.current = true; startDaily(); } }, [openDaily, gl, token, startDaily]);

  const enableTilt = useCallback(async () => {
    try {
      if (typeof DeviceOrientationEvent === 'undefined') throw new Error('absent');
      if (typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') throw new Error('refusé'); }
      if (!g.current.listening) { window.addEventListener('deviceorientation', (e) => { if (e.gamma !== null && e.gamma !== undefined) g.current.gamma = e.gamma; }, { passive: true }); g.current.listening = true; }
      g.current.tilt = true; g.current.base = g.current.gamma; setTiltOn(true);
      setSensorMsg(T('Capteur activé : incline le téléphone doucement. Règle la sensibilité ci-dessous.', 'Sensor on: tilt the phone gently. Adjust the sensitivity below.'));
    } catch { g.current.tilt = false; setTiltOn(false); setSensorMsg(T('Capteur non disponible ou refusé. Les boutons ◀ ▶ restent actifs.', 'Sensor unavailable or refused. The ◀ ▶ buttons stay active.')); }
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
        world.current = w; w.setCourse(3, true); setGl('ok');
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
              if (s.runId) { const id = s.runId; s.runId = null; api(`/api/challenges/moto/${id}/finish`, { method: 'POST', token: s.token, body: { inputs: s.inputs } }).then(setDailyRes).catch((e) => setDailyRes({ error: e.message || T('erreur', 'error') })); }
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
        {gl === 'loading' && <div className="mr-overlay small"><h2>{T('Chargement de la route…', 'Loading the road…')}</h2></div>}
        {gl === 'none' && (
          <div className="mr-overlay small"><h2>{T('3D indisponible', '3D unavailable')}</h2><p>{T('Ton appareil ou ton navigateur ne peut pas afficher la 3D (WebGL). Mets à jour ton navigateur ou essaie sur un autre appareil.', 'Your device or browser cannot display 3D (WebGL). Update your browser or try another device.')}</p><button className="ghost-btn wide" onClick={onExit}>{T('← Retour aux jeux', '← Back to the games')}</button></div>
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
              <button className="mr-icon" onClick={() => setScreen(screen === 'paused' ? 'playing' : 'paused')} aria-label={screen === 'paused' ? T('Reprendre', 'Resume') : 'Pause'}>{screen === 'paused' ? '▶' : 'Ⅱ'}</button>
              <button className="mr-icon" onClick={toggleMute} aria-label={prefs.mute ? T('Activer le son', 'Unmute') : T('Couper le son', 'Mute')}>{prefs.mute ? '🔇' : '🔊'}</button>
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
            <h2><img className="mr-logo" src="/assets/moto/logo.webp" alt="Moto Rush" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> <small>{T('bêta', 'beta')}</small></h2>
            <p className="muted">{T('Double les véhicules, évite les obstacles et atteins la ligne d’arrivée.', 'Overtake vehicles, avoid obstacles and reach the finish line.')}</p>
            <ul className="mr-rules">
              <li>{T('Incline ton téléphone ou utilise ◀ ▶ pour diriger.', 'Tilt your phone or use ◀ ▶ to steer.')}</li>
              <li>{T(<><b>ACCÉLÉRER</b>, <b>FREIN</b>, et <b>BOOST</b> (réserve limitée, elle se recharge).</>, <><b>ACCELERATE</b>, <b>BRAKE</b>, and <b>BOOST</b> (limited reserve, it recharges).</>)}</li>
              <li>{T(<><b>Aucune pièce sur la route.</b> Le jeton de victoire n’apparaît qu’à l’arrivée.</>, <><b>No coins on the road.</b> The victory token only appears at the finish.</>)}</li>
            </ul>
            {token && (
              <div className="mr-daily">
                <b>🔥 {T('Course du jour', 'Today’s race')}</b>
                <span>{dailyInfo ? `${T('Niveau', 'Level')} ${dailyInfo.level} · ${T('même parcours pour tous', 'same course for everyone')} · ${T('essais', 'tries')} ${dailyInfo.attemptsUsed}/${dailyInfo.attemptsMax}${dailyInfo.bestTicks ? ` · ${T('meilleur', 'best')} ${(dailyInfo.bestTicks / 60).toFixed(1)} s` : ''}` : T('Chargement…', 'Loading…')}</span>
                {dailyInfo && dailyInfo.sessionQiva > 0 && <small className="mr-note">{dailyInfo.sessionOpen ? T(`Session en cours : ${dailyInfo.sessionFails}/${dailyInfo.sessionFailsMax} échecs. Tu continues sans payer jusqu’au ${dailyInfo.sessionFailsMax}e échec.`, `Session in progress: ${dailyInfo.sessionFails}/${dailyInfo.sessionFailsMax} failures. You keep playing without paying until failure number ${dailyInfo.sessionFailsMax}.`) : T(`Course de ${dailyInfo.sessionQiva} QIVA, pris sur ton solde. Tu peux échouer ${dailyInfo.sessionFailsMax - 1} fois et continuer ; au ${dailyInfo.sessionFailsMax}e échec la session est terminée, et il faut en lancer une nouvelle.`, `Race costing ${dailyInfo.sessionQiva} QIVA, taken from your balance. You can fail ${dailyInfo.sessionFailsMax - 1} times and keep going; at failure number ${dailyInfo.sessionFailsMax} the session ends and you must start a new one.`)}</small>}
                <button className="gold-btn wide" disabled={!dailyInfo || dailyInfo.attemptsUsed >= dailyInfo.attemptsMax} onClick={() => startDaily()}>{dailyInfo && dailyInfo.sessionQiva > 0 && !dailyInfo.sessionOpen ? `${T('Courir', 'Race')} · ${dailyInfo.sessionQiva} QIVA ▶` : T('Courir le défi du jour ▶', 'Run today’s challenge ▶')}</button>
                {dailyErr && <small className="mr-note" role="alert">{dailyErr}</small>}
                <DailyBoard token={token} refreshKey={dailyInfo?.attemptsUsed} />
              </div>
            )}
            <div className="mr-levels">
              {LEVELS.map((l, i) => {
                const n = i + 1, ok = n <= save.unlocked, b = save.best[n];
                return (
                  <button key={l.name} className={`mr-level${ok ? '' : ' off'}`} disabled={!ok} onClick={() => (token && dailyInfo?.courses ? startDaily(n) : start(n))}>
                    <b>{ok ? MOOD_ICON[moodForLevel(n)] : '🔒'}</b><span>{n}. {T(l.name, LV_EN[l.name] || l.name)}<small>{l.goal} m{dailyInfo?.courses?.[i] ? ` · ${dailyInfo.courses[i].open ? `${T('session en cours', 'session in progress')} ${dailyInfo.courses[i].fails}/${dailyInfo.sessionFailsMax}` : `${dailyInfo.courses[i].price} QIVA`}${dailyInfo.courses[i].daily ? T(' · classée', ' · ranked') : ''}` : ''}{b ? ` · ${'★'.repeat(b.stars)}${'☆'.repeat(3 - b.stars)}` : ''}</small></span>
                  </button>
                );
              })}
            </div>
            <button className="ghost-btn wide" onClick={enableTilt}>{tiltOn ? T('✓ Capteur de mouvement activé', '✓ Motion sensor on') : T('ACTIVER LE CAPTEUR DE MOUVEMENT', 'ENABLE MOTION SENSOR')}</button>
            <label className="mr-sens">{T('Sensibilité de l’inclinaison', 'Tilt sensitivity')} <b>{prefs.sens.toFixed(1)}</b>
              <input type="range" min="0.6" max="1.8" step="0.1" value={prefs.sens} onChange={(e) => setPrefs((p) => ({ ...p, sens: Number(e.target.value) }))} />
            </label>
            <p className="mr-note">{sensorMsg}</p>
            <div className="mr-row">
              <button className="ghost-btn" onClick={toggleMute}>{prefs.mute ? T('🔇 Son coupé', '🔇 Sound off') : T('🔊 Son activé', '🔊 Sound on')}</button>
              <button className="ghost-btn" onClick={onExit}>{T('← Retour', '← Back')}</button>
            </div>
            <p className="mr-note">{T('Sons synthétisés (moteur, vent, freins) : ce ne sont pas des enregistrements.', 'Synthesized sounds (engine, wind, brakes): they are not recordings.')}</p>
          </div>
        )}
        {screen === 'paused' && (
          <div className="mr-overlay small">
            <h2>Pause</h2>
            <button className="gold-btn wide" onClick={() => setScreen('playing')}>{T('Reprendre', 'Resume')}</button>
            {tiltOn && <button className="ghost-btn wide" onClick={() => { g.current.base = g.current.gamma; }}>{T('Recalibrer l’inclinaison', 'Recalibrate tilt')}</button>}
            <button className="ghost-btn wide" onClick={() => start(level)}>{T('Recommencer', 'Restart')}</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>{T('Niveaux', 'Levels')}</button>
          </div>
        )}
        {screen === 'chest' && result && <ChestScene stars={result.stars} daily={isDaily} onDone={() => setScreen('result')} />}
        {screen === 'result' && result && (
          <div className="mr-overlay small">
            {result.won ? (
              <>
                <div className="mr-token" aria-hidden="true">★</div>
                <h2>{T('Destination atteinte !', 'Destination reached!')}</h2>
                <p className="mr-stars" aria-label={`${result.stars} ${T('étoiles sur 3', 'stars out of 3')}`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</p>
                <p>{T(<><b>Jeton de victoire</b> obtenu à l’arrivée.</>, <><b>Victory token</b> earned at the finish.</>)} {result.hits === 0 ? T('Sans aucune collision !', 'No collision at all!') : T(`${result.hits} collision${result.hits > 1 ? 's' : ''}.`, `${result.hits} collision${result.hits > 1 ? 's' : ''}.`)}</p>
                {dailyRes ? (dailyRes.error ? <p className="mr-note">{T('Score non enregistré', 'Score not saved')} : {dailyRes.error}</p>
                  : dailyRes.rejected ? <p className="mr-note">{T('Course non validée par le serveur (temps ou jour invalide).', 'Race not validated by the server (invalid time or day).')}</p>
                  : !dailyRes.won && dailyRes.sessionLost ? <p className="mr-note">{T('Session terminée', 'Session over')} : {dailyRes.sessionFailsMax} {T('échecs. Pour continuer, lance une nouvelle session de course.', 'failures. To continue, start a new race session.')}</p>
                  : !dailyRes.won && dailyRes.sessionFailsMax && dailyRes.sessionFails === dailyRes.sessionFailsMax - 1 ? <p className="mr-note">{T('Attention : encore un échec et ta session est terminée. Tu peux continuer.', 'Careful: one more failure and your session is over. You can keep going.')}</p>
                  : <p className="mr-note">{T('Temps validé', 'Time validated')} : <b>{(dailyRes.ticks / 60).toFixed(1)} s</b>{dailyRes.bestTicks ? ` · ${T('meilleur du jour', 'best of the day')} ${(dailyRes.bestTicks / 60).toFixed(1)} s` : ''}. {T('Le classement du jour est arrêté après minuit UTC.', 'Today’s ranking closes after midnight UTC.')}</p>)
                  : <p className="mr-note">{T('Entraînement : récompense visuelle uniquement. Seule la « Course du jour » compte pour le classement.', 'Practice: visual reward only. Only “Today’s race” counts for the ranking.')}</p>}
              </>
            ) : (
              <>
                <h2>💥 {T('Course terminée', 'Race over')}</h2>
                <p>{T('Plus de vies après', 'Out of lives after')} {result.distance} m {T('sur', 'out of')} {result.goal} m. {T('Réessaie pour atteindre l’arrivée.', 'Try again to reach the finish.')}</p>{isDaily && <p className="mr-note">{T('Course du jour non terminée : cet essai est compté, il t’en reste dans le menu.', 'Today’s race not finished: this try counts, see the menu for the tries left.')}</p>}
              </>
            )}
            {result.won && level < LEVELS.length && <button className="gold-btn wide" onClick={() => start(level + 1)}>{T('Niveau suivant →', 'Next level →')}</button>}
            <button className={result.won ? 'ghost-btn wide' : 'gold-btn wide'} onClick={() => start(level)}>{result.won ? T('Rejouer', 'Play again') : T('Recommencer', 'Restart')}</button>
            <button className="ghost-btn wide" onClick={() => setScreen('menu')}>{T('Niveaux', 'Levels')}</button>
          </div>
        )}
      </div>
      <span hidden data-mood={mood} />
    </div>
  );
}
