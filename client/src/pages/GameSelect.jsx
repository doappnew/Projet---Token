import React, { useEffect, useRef } from 'react';
import { GAMES } from '../games.js';
import { Logo, XpBar } from '../components/ui.jsx';
import { APP_NAME } from '../brand.js';
import DailyChallenges from '../components/DailyChallenges.jsx';

// Média marketing : vidéo courte en boucle (muette) si /assets/promo/<nom>.mp4 existe, sinon image, sinon illustration de secours.
// La vidéo ne joue que lorsqu'elle est visible à l'écran : économie de batterie et de fluidité.
function Promo({ name, fallback, icon, className = '', alt = '', eager = false }) {
  const ref = useRef(null);
  const [mode, setMode] = React.useState('video'); // video -> image -> icon
  const [src, setSrc] = React.useState(`/assets/promo/${name}.webp`);
  useEffect(() => {
    const v = ref.current; if (!v || mode !== 'video') return undefined;
    if (typeof IntersectionObserver !== 'function') { v.play?.().catch(() => {}); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause?.(); }, { threshold: 0.25 });
    io.observe(v); return () => io.disconnect();
  }, [mode]);
  if (mode === 'icon') return <span className="esp-icon" aria-hidden="true">{icon}</span>;
  if (mode === 'video') {
    return (
      <video ref={ref} className={className} poster={`/assets/promo/${name}.webp`} muted loop playsInline preload={eager ? 'auto' : 'metadata'}
        autoPlay={eager} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} disablePictureInPicture
        onError={() => setMode('image')}>
        <source src={`/assets/promo/${name}.mp4`} type="video/mp4" onError={() => setMode('image')} />
      </video>
    );
  }
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" draggable="false"
    onError={() => { if (fallback && src !== fallback) setSrc(fallback); else setMode('icon'); }} />;
}

const SLIDES = [
  { name: 'hero', label: 'ORQIVANA', game: null },
  { name: 'aqua', label: 'Aqua Hunt', game: 'aqua' },
  { name: 'quiz', label: 'Quiz', game: 'quiz' },
  { name: 'moto', label: 'Moto Rush · bêta', game: 'moto' },
];

// Visuel principal : les quatre vidéos défilent toutes seules, une à la fois (la suivante démarre à la fin de la précédente).
function HeroCarousel({ onChoose }) {
  const [cur, setCur] = React.useState(0);
  const [seen, setSeen] = React.useState(true);
  const box = useRef(null);
  const vids = useRef([]);
  const bad = useRef(new Set());
  const next = React.useCallback((from) => {
    for (let k = 1; k <= SLIDES.length; k += 1) { const n = (from + k) % SLIDES.length; if (!bad.current.has(n)) { setCur(n); return; } }
  }, []);
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function' || !box.current) return undefined;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(box.current); return () => io.disconnect();
  }, []);
  useEffect(() => {
    vids.current.forEach((v, i) => { if (!v) return; if (i !== cur || !seen) v.pause(); });
    const v = vids.current[cur];
    if (v && seen) { if (v.ended) v.currentTime = 0; v.play?.().catch(() => {}); }
  }, [cur, seen]);
  const slide = SLIDES[cur];
  const open = () => { if (slide.game) onChoose(slide.game); };
  return (
    <div className="esp-car" ref={box}>
      <div className="esp-car-stage" onClick={open} role={slide.game ? 'button' : undefined} aria-label={slide.game ? `Jouer à ${slide.label}` : undefined}>
        {SLIDES.map((sl, i) => (
          <video key={sl.name} ref={(el) => { vids.current[i] = el; }} className={i === cur ? 'on' : ''}
            poster={`/assets/promo/${sl.name}.webp`} muted playsInline preload={i === cur || i === (cur + 1) % SLIDES.length ? 'auto' : 'none'}
            disablePictureInPicture aria-hidden="true"
            onEnded={() => { if (i === cur) next(i); }}
            onError={() => { bad.current.add(i); if (i === cur) next(i); }}>
            <source src={`/assets/promo/${sl.name}.mp4`} type="video/mp4" />
          </video>
        ))}
        <span className="esp-car-label">{slide.label}</span>
      </div>
      <div className="esp-car-dots" role="tablist" aria-label="Choisir une vidéo">
        {SLIDES.map((sl, i) => <button key={sl.name} role="tab" aria-selected={i === cur} aria-label={sl.label} className={i === cur ? 'on' : ''} onClick={() => setCur(i)} />)}
      </div>
    </div>
  );
}

const CATS = [['culture-generale', 'Culture générale'], ['afrique', 'Afrique'], ['sciences-technologies', 'Sciences'], ['sport', 'Sport'], ['histoire-civilisations', 'Histoire'], ['crypto-web3', 'Crypto & Web3']];
const STEPS = [
  ['🎮', 'Joue', 'Quiz ou chasse sous-marine : choisis ton jeu et lance-toi en quelques secondes.'],
  ['🪙', 'Gagne des pièces', 'Chaque bonne réponse et chaque capture te rapportent XP et pièces virtuelles.'],
  ['🏆', 'Progresse', 'Monte de niveau, réussis les défis du jour et grimpe dans les classements.'],
];

// Esplanade d'accueil : une vitrine à faire défiler qui met les jeux en avant.
export default function GameSelect({ player, progress, onChoose, onLogout, onWallet }) {
  const games = useRef(null);
  const toGames = () => games.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const first = GAMES.find((g) => g.available);
  return (
    <div className="esp">
      <header className="esp-top">
        <Logo />
        <div className="esp-me">
          <span className="esp-avatar" aria-hidden="true"><img src="/assets/mascotte-orqivana.webp" alt="" draggable="false" /></span>
          <b>{player.username}</b>
          {onWallet && <button className="esp-out" onClick={onWallet} aria-label="Mon portefeuille" title="Mon portefeuille">✦</button>}
          <button className="esp-out" onClick={onLogout} aria-label="Déconnexion" title="Déconnexion">⏻</button>
        </div>
      </header>

      <section className="esp-hero">
        <HeroCarousel onChoose={onChoose} />
        <div className="esp-hero-shade" aria-hidden="true" />
        <div className="esp-hero-text">
          <span className="esp-badge">🏆 PLAY • LEARN • WIN</span>
          <h1>Joue. <span>Apprends.</span> Gagne.</h1>
          <p>Des jeux rapides, des défis chaque jour et des classements pour montrer qui tu es.</p>
          <div className="esp-cta">
            <button className="gold-btn esp-big" onClick={() => first && onChoose(first.id)}>▶ Jouer maintenant</button>
            <button className="ghost-btn" onClick={toGames}>Voir les jeux ↓</button>
          </div>
        </div>
      </section>

      <section className="esp-card panel">
        <div className="esp-card-id">
          <span className="esp-avatar big" aria-hidden="true"><img src="/assets/mascotte-orqivana.webp" alt="" draggable="false" /></span>
          <div><small>BIENVENUE</small><b>{player.username}</b>{progress && <em>Niveau {progress.level} · {progress.rank}</em>}</div>
        </div>
        {progress && <XpBar p={progress} />}
        <div className="esp-quick" role="group" aria-label="Accès rapide">
          {GAMES.map((g) => (
            <button key={g.id} className={`esp-chip${g.available ? '' : ' off'}`} disabled={!g.available} onClick={() => onChoose(g.id)}
              aria-label={g.available ? `Jouer à ${g.title}` : `${g.title}, bientôt disponible`}>
              <span aria-hidden="true">{g.icon}</span><b>{g.title.replace('ORQIVANA ', '')}</b><small>{g.available ? 'Jouer' : 'Bientôt'}</small>
            </button>
          ))}
        </div>
      </section>

      <DailyChallenges onChoose={onChoose} />

      <div className="esp-ticker" aria-hidden="true"><div>
        {[0, 1].map((k) => <span key={k}>★ 2 JEUX &nbsp;•&nbsp; 6 CATÉGORIES &nbsp;•&nbsp; DÉFI DU JOUR &nbsp;•&nbsp; CLASSEMENTS &nbsp;•&nbsp; PLAY • LEARN • WIN &nbsp;•&nbsp;</span>)}
      </div></div>

      <section className="esp-games" ref={games}>
        <h2>Nos jeux</h2>
        {GAMES.map((g, i) => (
          <article key={g.id} className={`esp-game gs-${g.id}${g.available ? '' : ' soon'}${i % 2 ? ' alt' : ''}`}>
            <div className="esp-game-art">
              <Promo name={g.promo} fallback={g.image ? `/assets/${g.image}.webp` : ''} icon={g.icon} alt="" />
              {!g.available && <em className="soon-tag">Bientôt disponible</em>}
            </div>
            <div className="esp-game-body">
              <small>{g.tagline}</small>
              <h3>{g.title}</h3>
              <p>{g.text}</p>
              {g.available
                ? <button className="gold-btn" onClick={() => onChoose(g.id)} aria-label={`Jouer à ${g.title}`}>Jouer ▶</button>
                : <button className="ghost-btn" disabled>À venir</button>}
            </div>
          </article>
        ))}
      </section>

      <section className="esp-steps">
        <h2>Comment ça marche</h2>
        <div className="esp-steps-grid">
          {STEPS.map(([ic, t, p]) => <div className="panel esp-step" key={t}><span aria-hidden="true">{ic}</span><h3>{t}</h3><p>{p}</p></div>)}
        </div>
      </section>

      <section className="esp-cats">
        <h2>6 univers de questions</h2>
        <div className="esp-cats-row">
          {CATS.map(([id, label]) => <div key={id}><img src={`/assets/${id}.webp`} alt="" loading="lazy" draggable="false" /><span>{label}</span></div>)}
        </div>
      </section>

      <footer className="esp-foot">
        <b>{APP_NAME}</b>
        <span>PLAY • LEARN • WIN</span>
        <small>Les pièces et points sont virtuels, sans valeur monétaire.</small>
        <small><a href="/privacy">Confidentialité</a> · <a href="/terms">Conditions d’utilisation</a></small>
      </footer>
      <nav className="hub-nav" aria-label="Navigation générale">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><b aria-hidden="true">▦</b><span>Jeux</span></button>
        <button onClick={() => document.querySelector('.dc')?.scrollIntoView({ behavior: 'smooth' })}><b aria-hidden="true">🔥</b><span>Défis</span></button>
        {onWallet && <button onClick={onWallet}><b aria-hidden="true">✦</b><span>Portefeuille</span></button>}
        <button onClick={onLogout}><b aria-hidden="true">⏻</b><span>Déconnexion</span></button>
      </nav>
    </div>
  );
}
