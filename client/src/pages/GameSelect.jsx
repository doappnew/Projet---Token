import { rankLabel } from '../brand.js';
import React, { useEffect, useRef } from 'react';
import { GAMES } from '../games.js';
import { Logo, XpBar, LangToggle } from '../components/ui.jsx';
import { useLang } from '../i18n.js';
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

// Vidéos du carrousel : la championne et sa coupe d'abord, puis le Quiz. Les vidéos des jeux en pause (aqua, moto) restent dans /assets/promo mais ne sont plus montrées.
const SLIDES = [
  { name: 'hero', label: 'ORQIVANA Quiz', game: 'quiz' },
  { name: 'quiz', label: 'Quiz', game: 'quiz' },
];

// Visuel principal : les quatre vidéos défilent toutes seules, une à la fois (la suivante démarre à la fin de la précédente).
function HeroCarousel({ onChoose }) {
  const { tr } = useLang();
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
      <div className="esp-car-stage" onClick={open} role={slide.game ? 'button' : undefined} aria-label={slide.game ? `${tr('Jouer à', 'Play')} ${slide.label}` : undefined}>
        {SLIDES.map((sl, i) => (
          <video key={sl.name} ref={(el) => { vids.current[i] = el; }} className={i === cur ? 'on' : ''}
            poster={`/assets/promo/${sl.name}.webp`} muted playsInline preload={i === cur || i === (cur + 1) % SLIDES.length ? 'auto' : 'none'}
            disablePictureInPicture aria-hidden="true"
            onEnded={() => { if (i === cur) next(i); }}
            onError={() => { bad.current.add(i); if (i === cur) next(i); }}>
            <source src={`/assets/promo/${sl.name}.mp4`} type="video/mp4" />
          </video>
        ))}
        <span className="esp-car-label">{slide.label.replace('bêta', tr('bêta', 'beta'))}</span>
      </div>
      <div className="esp-car-dots" role="tablist" aria-label={tr('Choisir une vidéo', 'Choose a video')}>
        {SLIDES.map((sl, i) => <button key={sl.name} role="tab" aria-selected={i === cur} aria-label={sl.label} className={i === cur ? 'on' : ''} onClick={() => setCur(i)} />)}
      </div>
    </div>
  );
}

const CATS = [
  { img: 'culture-generale', tone: 'blue', fr: 'Culture générale', en: 'General knowledge',
    txt: ['Le grand classique : géographie, arts, littérature, inventions, actualité du savoir. Ici, tout le monde peut briller.', 'The great classic: geography, arts, literature, inventions and everyday knowledge. Anyone can shine here.'],
    challenge: ['Le défi : enchaîner les bonnes réponses sans te laisser surprendre par la variété des sujets.', 'The challenge: chain right answers without being caught out by the variety of topics.'],
    why: ['Pourquoi c’est important : une culture large, c’est comprendre le monde et mieux parler avec tous.', 'Why it matters: broad knowledge helps you understand the world and talk with anyone.'] },
  { img: 'afrique', tone: 'green', fr: 'Afrique', en: 'Africa',
    txt: ['Royaumes, empires, résistances, indépendances, peuples et paysages : un voyage dans l’histoire et la vie du continent.', 'Kingdoms, empires, resistance, independence, peoples and landscapes: a journey through the continent’s history and life.'],
    challenge: ['Le défi : réussir les questions d’histoire africaine, souvent absentes des manuels.', 'The challenge: ace the African history questions, often missing from textbooks.'],
    why: ['Pourquoi c’est important : connaître son histoire, c’est savoir d’où l’on vient et où l’on peut aller.', 'Why it matters: knowing your history means knowing where you come from and where you can go.'] },
  { img: 'europe', tone: 'blue', fr: 'Europe', en: 'Europe',
    txt: ['Capitales, fleuves, monuments, révolutions et traités : un voyage à travers le continent des mille histoires.', 'Capitals, rivers, monuments, revolutions and treaties: a journey across the continent of a thousand stories.'],
    challenge: ['Le défi : situer les pays, les villes et les grandes dates de l’Europe.', 'The challenge: place Europe’s countries, cities and key dates.'],
    why: ['Pourquoi c’est important : l’Europe a façonné une grande partie de l’histoire mondiale moderne.', 'Why it matters: Europe shaped a large part of modern world history.'] },
  { img: 'asie', tone: 'orange', fr: 'Asie', en: 'Asia',
    txt: ['Du Japon à l’Arabie, de l’Himalaya à l’Indonésie : empires, géants démographiques, cultures et paysages du plus grand continent.', 'From Japan to Arabia, from the Himalayas to Indonesia: empires, demographic giants, cultures and landscapes of the largest continent.'],
    challenge: ['Le défi : retrouver les capitales, les dynasties et les records géographiques.', 'The challenge: find the capitals, dynasties and geographic records.'],
    why: ['Pourquoi c’est important : l’Asie abrite plus de la moitié de l’humanité.', 'Why it matters: Asia is home to more than half of humanity.'] },
  { img: 'ameriques', tone: 'lime', fr: 'Amériques', en: 'The Americas',
    txt: ['Du Canada à la Patagonie : civilisations précolombiennes, indépendances, fleuves géants et grandes métropoles.', 'From Canada to Patagonia: pre-Columbian civilizations, independence, giant rivers and great cities.'],
    challenge: ['Le défi : distinguer l’Amérique du Nord, centrale et du Sud, et leurs histoires.', 'The challenge: tell North, Central and South America apart, and their histories.'],
    why: ['Pourquoi c’est important : les Amériques relient des peuples et des cultures du monde entier.', 'Why it matters: the Americas link peoples and cultures from all over the world.'] },
  { img: 'oceanie', tone: 'cyan', fr: 'Océanie', en: 'Oceania',
    txt: ['Australie, Nouvelle-Zélande et îles du Pacifique : récifs, peuples premiers, volcans et navigateurs.', 'Australia, New Zealand and the Pacific islands: reefs, first peoples, volcanoes and navigators.'],
    challenge: ['Le défi : connaître les capitales et les îles que l’on oublie trop souvent.', 'The challenge: know the capitals and islands that are too often forgotten.'],
    why: ['Pourquoi c’est important : l’Océanie est la région la plus insulaire du monde, et l’une des plus fragiles face au climat.', 'Why it matters: Oceania is the most island-rich region on Earth, and one of the most exposed to climate change.'] },
  { img: 'sciences-technologies', tone: 'cyan', fr: 'Sciences & technologies', en: 'Science & technology',
    txt: ['Corps humain, espace, énergie, informatique, découvertes : explore comment fonctionne le monde et ce qui le change.', 'Human body, space, energy, computing, discoveries: explore how the world works and what is changing it.'],
    challenge: ['Le défi : comprendre vite, répondre juste, et repérer le vrai du faux.', 'The challenge: understand fast, answer right, and tell fact from fiction.'],
    why: ['Pourquoi c’est important : la science et la technologie construisent nos métiers de demain.', 'Why it matters: science and technology build tomorrow’s jobs.'] },
  { img: 'sport', tone: 'lime', fr: 'Sport', en: 'Sport',
    txt: ['Football, athlétisme, grandes compétitions, records et légendes : pour les fans qui connaissent leurs classiques.', 'Football, athletics, major competitions, records and legends: for fans who know their classics.'],
    challenge: ['Le défi : prouver que tu connais le sport mieux que tes amis.', 'The challenge: prove you know sport better than your friends.'],
    why: ['Pourquoi c’est important : le sport rassemble, inspire et enseigne la discipline et l’esprit d’équipe.', 'Why it matters: sport unites, inspires and teaches discipline and teamwork.'] },
  { img: 'histoire-civilisations', tone: 'orange', fr: 'Histoire & civilisations', en: 'History & civilizations',
    txt: ['De l’Égypte ancienne aux grandes révolutions : voyage à travers les empires, les inventions et les tournants du monde.', 'From ancient Egypt to the great revolutions: travel through empires, inventions and the turning points of the world.'],
    challenge: ['Le défi : replacer les événements dans le bon siècle et le bon pays.', 'The challenge: place events in the right century and the right country.'],
    why: ['Pourquoi c’est important : comprendre le passé aide à mieux lire le présent.', 'Why it matters: understanding the past helps you read the present.'] },
  { img: 'crypto-web3', tone: 'violet', fr: 'Crypto, blockchain & Web3', en: 'Crypto, blockchain & Web3',
    txt: ['Blockchain, portefeuilles, sécurité, réseaux : apprendre sans spéculer. Ici, on explique, on ne donne aucun conseil d’investissement.', 'Blockchain, wallets, security, networks: learn without speculating. We explain, we never give investment advice.'],
    challenge: ['Le défi : maîtriser le vocabulaire et les bons réflexes de sécurité.', 'The challenge: master the vocabulary and the right security habits.'],
    why: ['Pourquoi c’est important : mieux comprendre la finance numérique protège des arnaques.', 'Why it matters: understanding digital finance protects you from scams.'] },
];
const STEPS = [
  ['🎮', 'Joue', 'Choisis une catégorie ou le défi du jour, et lance-toi en quelques secondes.', 'Play', 'Pick a category or the daily challenge and start in seconds.'],
  ['🪙', 'Obtiens des points', 'Chaque bonne réponse te rapporte de l’XP, des points et des trophées virtuels.', 'Earn points', 'Every right answer earns you virtual XP, points and trophies.'],
  ['🏆', 'Progresse', 'Monte de niveau, réussis les défis du jour par niveau et grimpe dans le classement.', 'Level up', 'Gain levels, complete the daily challenges by level and climb the ranking.'],
];

// Esplanade d'accueil : une vitrine à faire défiler qui met les jeux en avant.
// Courte vidéo d'une catégorie : elle ne se charge et ne joue que lorsqu'elle est visible (économie de données), en boucle et sans son.
function CatVideo({ name, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!v.src) v.src = `/assets/cats/${name}.mp4`; v.play?.().catch(() => {}); } else v.pause?.();
    }, { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, [name]);
  return <video ref={ref} className="esp-cat-video" poster={`/assets/cats/${name}.poster.webp`} muted loop playsInline preload="none" aria-label={label} />;
}

export default function GameSelect({ player, progress, onChoose, onProfile, onWallet, onAdmin, guest = false, onStart }) {
  const { lang, tr } = useLang();
  const G = (g, k) => (lang === 'en' && g.en?.[k]) || g[k];
  const games = useRef(null);
  const toGames = () => games.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const first = GAMES.find((g) => g.available);
  return (
    <div className="esp">
      <header className="esp-top">
        <Logo />
        <div className="esp-me">
          <LangToggle />
          {guest && <button className="gold-btn esp-login" onClick={onStart}>{tr('Se connecter', 'Log in')}</button>}
          {!guest && <button className="esp-avatar" onClick={() => first && onProfile?.(first.id)} aria-label={tr('Mon profil', 'My profile')} title={tr('Mon profil', 'My profile')}><img src="/assets/mascotte-orqivana.webp" alt="" draggable="false" /></button>}
          {!guest && <b>{player.username}</b>}
          {onAdmin && <button className="esp-out" onClick={onAdmin} aria-label="Espace administrateur" title="Administrateur">🛡</button>}
          {!guest && onWallet && (
            <button className="esp-out esp-wallet" onClick={onWallet} aria-label={tr('Mon portefeuille', 'My wallet')} title={tr('Mon portefeuille', 'My wallet')}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H17a1 1 0 0 1 1 1v1.5" />
                <rect x="3" y="7.5" width="18" height="12" rx="2.5" />
                <path d="M16.5 13.5h4.5v3h-4.5a1.5 1.5 0 0 1 0-3z" fill="currentColor" />
              </svg>
              <span>{tr('Portefeuille', 'Wallet')}</span>
            </button>
          )}
        </div>
      </header>

      <section className="esp-hero">
        <HeroCarousel onChoose={onChoose} />
        <div className="esp-hero-shade" aria-hidden="true" />
        <div className="esp-hero-text">
          <span className="esp-badge">🏆 {tr('LE QUIZ QUI T’EMMÈNE AUTOUR DU MONDE', 'THE QUIZ THAT TAKES YOU AROUND THE WORLD')}</span>
          <h1>{tr(<>Es-tu <span>plus fort</span> que le monde ?</>, <>Are you <span>smarter</span> than the world?</>)}</h1>
          <p>{tr('Un défi gratuit chaque jour. 10 univers dont les 5 continents, un classement du jour.', 'One free challenge every day. 10 universes including the 5 continents, a daily leaderboard.')}</p>
          <div className="esp-cta">
            <button className="gold-btn esp-big glow" onClick={() => (guest ? onStart() : first && onChoose(first.id))}>{guest ? tr('▶ Jouer gratuitement', '▶ Play for free') : tr('▶ Jouer maintenant', '▶ Play now')}</button>
            <button className="ghost-btn" onClick={toGames}>{tr('Découvrir ↓', 'Discover ↓')}</button>
          </div>
          <small className="esp-note">{guest ? tr('Connexion avec ton compte Pi · aucun jeu d’argent', 'Sign in with your Pi account · no gambling') : tr('Défi du jour gratuit · aucun jeu d’argent', 'Free daily challenge · no gambling')}</small>
        </div>
      </section>

      {!guest && <section className="esp-card panel">
        <div className="esp-card-id">
          <span className="esp-avatar big" aria-hidden="true"><img src="/assets/mascotte-orqivana.webp" alt="" draggable="false" /></span>
          <div><small>{tr('BIENVENUE', 'WELCOME')}</small><b>{player.username}</b>{progress && <em>{tr('Niveau', 'Level')} {progress.level} · {rankLabel(progress.rank, lang)}</em>}</div>
        </div>
        {progress && <XpBar p={progress} />}
        <div className="esp-quick" role="group" aria-label="Accès rapide">
          {GAMES.map((g) => (
            <button key={g.id} className={`esp-chip${g.available ? '' : ' off'}`} disabled={!g.available} onClick={() => onChoose(g.id)}
              aria-label={g.available ? `${tr('Jouer à', 'Play')} ${g.title}` : `${g.title}, ${tr('bientôt disponible', 'coming soon')}`}>
              <span aria-hidden="true">{g.icon}</span><b>{g.title.replace('ORQIVANA ', '')}</b><small>{g.available ? tr('Jouer', 'Play') : tr('Bientôt', 'Soon')}</small>
            </button>
          ))}
        </div>
      </section>}

      {!guest && <DailyChallenges onChoose={onChoose} only="quiz" />}

      <div className="esp-ticker" aria-hidden="true"><div>
        {[0, 1].map((k) => <span key={k}>{tr('★ QUIZ \u00a0•\u00a0 10 CATÉGORIES \u00a0•\u00a0 DÉFI DU JOUR \u00a0•\u00a0 CLASSEMENTS \u00a0•\u00a0 JOUER • APPRENDRE • DÉCOUVRIR \u00a0•\u00a0', '★ QUIZ \u00a0•\u00a0 10 CATEGORIES \u00a0•\u00a0 DAILY CHALLENGE \u00a0•\u00a0 RANKINGS \u00a0•\u00a0 PLAY • LEARN • DISCOVER \u00a0•\u00a0')}</span>)}
      </div></div>

      <section className="esp-games" ref={games}>
        <h2>{tr('Le jeu', 'The game')}</h2>
        {GAMES.map((g, i) => (
          <article key={g.id} className={`esp-game gs-${g.id}${g.available ? '' : ' soon'}${i % 2 ? ' alt' : ''}`}>
            <div className="esp-game-art">
              <Promo name={g.promo} fallback={g.image ? `/assets/${g.image}.webp` : ''} icon={g.icon} alt="" />
              {!g.available && <em className="soon-tag">{tr('Bientôt disponible', 'Coming soon')}</em>}
            </div>
            <div className="esp-game-body">
              <small>{G(g, 'tagline')}</small>
              <h3>{g.title}</h3>
              <p>{G(g, 'text')}</p>
              {g.available
                ? <button className="gold-btn" onClick={() => onChoose(g.id)} aria-label={`${tr('Jouer à', 'Play')} ${g.title}`}>{tr('Jouer ▶', 'Play ▶')}</button>
                : <button className="ghost-btn" disabled>{tr('À venir', 'Soon')}</button>}
            </div>
          </article>
        ))}
      </section>

      <section className="esp-cats">
        <h2>{tr('10 univers à conquérir', '10 universes to conquer')}</h2>
        {CATS.map((c, i) => (
          <article key={c.img} className={`esp-cat ${c.tone}${i % 2 ? ' alt' : ''}`}>
            <div className="esp-cat-art"><CatVideo name={c.img} label={tr(c.fr, c.en)} /></div>
            <div className="esp-cat-body">
              <small>{tr(`UNIVERS ${i + 1} / ${CATS.length}`, `UNIVERSE ${i + 1} / ${CATS.length}`)}</small>
              <h3>{tr(c.fr, c.en)}</h3>
              <p>{tr(...c.txt)}</p>
              <p className="esp-cat-ch">⚔️ {tr(...c.challenge)}</p>
              <p className="esp-cat-why">💡 {tr(...c.why)}</p>
              <button className="gold-btn" onClick={() => (guest ? onStart() : onChoose('quiz'))}>{guest ? tr('Jouer gratuitement ▶', 'Play for free ▶') : tr('Jouer ▶', 'Play ▶')}</button>
            </div>
          </article>
        ))}
      </section>

      <section className="esp-why">
        <h2>{tr('Pourquoi tu vas aimer', 'Why you will love it')}</h2>
        <div className="esp-why-grid">
          <div className="panel"><span aria-hidden="true">🎁</span><h3>{tr('Gratuit chaque jour', 'Free every day')}</h3><p>{tr('Un défi de 10 questions offert, les mêmes pour tous les joueurs.', 'A free 10-question challenge, the same for every player.')}</p></div>
          <div className="panel"><span aria-hidden="true">🌍</span><h3>{tr('Le monde entier', 'The whole world')}</h3><p>{tr('Cinq continents, sciences, sport, histoire, culture et blockchain : on apprend en jouant.', 'Five continents, science, sport, history, culture and blockchain: learn while you play.')}</p></div>
          <div className="panel"><span aria-hidden="true">🏆</span><h3>{tr('Classement du jour', 'Daily leaderboard')}</h3><p>{tr('Les 3 meilleurs gagnent des bonus de QIVA et des badges. Le savoir, pas la chance.', 'The top 3 win QIVA bonuses and badges. Knowledge, not luck.')}</p></div>
          <div className="panel"><span aria-hidden="true">⚡</span><h3>{tr('Recharge avec Pi', 'Top up with Pi')}</h3><p>{tr('Le QIVA est l’essence du jeu : 1 question = 1 QIVA. Dès 0,1 π pour une partie.', 'QIVA is the game’s fuel: 1 question = 1 QIVA. From 0.1 π for a game.')}</p></div>
        </div>
      </section>

      <section className="esp-steps">
        <h2>{tr('Comment ça marche', 'How it works')}</h2>
        <div className="esp-steps-grid">
          {STEPS.map(([ic, t, p, te, pe]) => <div className="panel esp-step" key={t}><span aria-hidden="true">{ic}</span><h3>{tr(t, te)}</h3><p>{tr(p, pe)}</p></div>)}
        </div>
      </section>

      <footer className="esp-foot">
        <b>{APP_NAME}</b>
        <span>{tr('JOUER • APPRENDRE • DÉCOUVRIR', 'PLAY • LEARN • DISCOVER')}</span>
        <small>{tr('Pas de jeu d’argent : le QIVA est de l’essence de jeu, achetée en π, qui ne se retire pas. Les défis du jour donnent de l’essence de jeu, pas d’argent. Les points et trophées sont virtuels.', 'No gambling: QIVA is game fuel, bought with π, that cannot be withdrawn. The daily challenges give game fuel, not money. Points and trophies are virtual.')}</small>
        <small><a href="/privacy">{tr('Confidentialité', 'Privacy')}</a> · <a href="/terms">{tr('Conditions d’utilisation', 'Terms of use')}</a></small>
      </footer>
    </div>
  );
}
