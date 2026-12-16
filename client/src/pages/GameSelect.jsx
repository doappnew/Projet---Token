import React, { useRef } from 'react';
import { GAMES } from '../games.js';
import { Logo } from '../components/ui.jsx';
import { APP_NAME } from '../brand.js';

// Image marketing : si /assets/promo/<nom>.webp existe on l'affiche, sinon l'illustration de secours.
function Promo({ name, fallback, icon, className = '', alt = '' }) {
  const [src, setSrc] = React.useState(`/assets/promo/${name}.webp`);
  const [dead, setDead] = React.useState(false);
  if (dead) return <span className="esp-icon" aria-hidden="true">{icon}</span>;
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" draggable="false"
    onError={() => { if (fallback && src !== fallback) setSrc(fallback); else setDead(true); }} />;
}

const CATS = [['culture-generale', 'Culture générale'], ['afrique', 'Afrique'], ['sciences-technologies', 'Sciences'], ['sport', 'Sport'], ['histoire-civilisations', 'Histoire'], ['crypto-web3', 'Crypto & Web3']];
const STEPS = [
  ['🎮', 'Joue', 'Quiz ou chasse sous-marine : choisis ton jeu et lance-toi en quelques secondes.'],
  ['🪙', 'Gagne des pièces', 'Chaque bonne réponse et chaque capture te rapportent XP et pièces virtuelles.'],
  ['🏆', 'Progresse', 'Monte de niveau, réussis les défis du jour et grimpe dans les classements.'],
];

// Esplanade d'accueil : une vitrine à faire défiler qui met les jeux en avant.
export default function GameSelect({ player, onChoose, onLogout }) {
  const games = useRef(null);
  const toGames = () => games.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const first = GAMES.find((g) => g.available);
  return (
    <div className="esp">
      <header className="gs-top">
        <Logo />
        <div className="gs-user"><span>{player.username}</span><button className="ghost-btn" onClick={onLogout}>Déconnexion</button></div>
      </header>

      <section className="esp-hero">
        <div className="esp-hero-text">
          <p className="eyebrow">BIENVENUE, {String(player.username).toUpperCase()}</p>
          <h1>Joue. <span>Apprends.</span> Gagne.</h1>
          <p>Des jeux rapides, des défis chaque jour et des classements pour montrer qui tu es.</p>
          <div className="esp-cta">
            <button className="gold-btn" onClick={() => first && onChoose(first.id)}>Jouer maintenant ▶</button>
            <button className="ghost-btn" onClick={toGames}>Voir les jeux ↓</button>
          </div>
        </div>
        <div className="esp-hero-art"><Promo name="hero" fallback="/assets/mascotte-orqivana.webp" alt="Joueuse ORQIVANA avec une coupe" /></div>
      </section>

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
    </div>
  );
}
