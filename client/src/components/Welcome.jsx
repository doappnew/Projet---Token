import React, { useEffect, useState } from 'react';
import { APP_NAME, APP_TAGLINE } from '../brand.js';
import { Img, LangToggle } from './ui.jsx';
import { useLang } from '../i18n.js';
import { PrivacyBody, TermsBody } from '../pages/Legal.jsx';

export const TERMS_KEY = 'orq_terms_v1';
export const termsAccepted = () => { try { return localStorage.getItem(TERMS_KEY) === '1'; } catch { return false; } };

const FISH = ['clownfish', 'blue-tang', 'yellow-tang', 'butterflyfish', 'pufferfish', 'lionfish'];

// Page de bienvenue : quelques secondes, puis elle disparaît toute seule (ou d'un toucher).
export function Splash({ onDone }) {
  const { tr } = useLang();
  const [out, setOut] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setOut(true), 3800);
    const t2 = setTimeout(onDone, 4400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);
  const skip = () => { setOut(true); setTimeout(onDone, 450); };
  return (
    <div className={`splash${out ? ' out' : ''}`} onClick={skip} role="presentation">
      <div className="sp-rays" aria-hidden="true" />
      <div className="sp-bubbles" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.7}s`, width: 8 + (i % 4) * 6, height: 8 + (i % 4) * 6 }} />)}</div>
      {FISH.map((f, i) => (
        <img key={f} className={`sp-fish f${i}`} src={`/assets/aqua/${f}.webp`} alt="" aria-hidden="true" draggable="false" />
      ))}
      <div className="sp-card">
        <div className="sp-stars" aria-hidden="true">✦ ✧ ✦</div>
        <div className="sp-hero">
          <Img name="mascotte-orqivana" alt="Mascotte ORQIVANA tenant une coupe" width={416} height={415} />
          <span className="sp-spark a" aria-hidden="true">✦</span><span className="sp-spark b" aria-hidden="true">✦</span>
        </div>
        <img src="/assets/logo-orqivana-rond.webp" alt="Logo ORQIVANA" width="110" height="110" style={{ width: 110, height: 110, borderRadius: "50%", margin: '0 auto 6px', display: 'block' }} />
        <h1 className="wordmark">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <div className="sp-cats" aria-hidden="true">
          {['culture-generale', 'afrique', 'sciences-technologies', 'sport', 'histoire-civilisations', 'crypto-web3'].map((c) => <img key={c} src={`/assets/${c}.webp`} alt="" draggable="false" />)}
        </div>
        <div className="sp-bar" aria-hidden="true"><span /></div>
        <small>{tr('Touche pour continuer', 'Tap to continue')}</small>
      </div>
    </div>
  );
}

// Politique + conditions : lecture jusqu'en bas, case à cocher, puis « Suivant ».
export function TermsGate({ onAccept }) {
  const { tr } = useLang();
  const [end, setEnd] = useState(false);
  const [ok, setOk] = useState(false);
  const onScroll = (e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 12) setEnd(true); };
  const next = () => { try { localStorage.setItem(TERMS_KEY, '1'); } catch { /* ignoré */ } onAccept(); };
  return (
    <div className="gate">
      <div className="gate-card panel">
        <h1 className="wordmark small">{APP_NAME}</h1>
        <LangToggle className="center" />
        <h2>{tr('Avant de commencer', 'Before you start')}</h2>
        <p className="muted-text center">{tr('Lis la politique de confidentialité et les conditions d’utilisation jusqu’en bas.', 'Read the privacy policy and the terms of use to the end.')}</p>
        <div className="gate-scroll legal-body" onScroll={onScroll} tabIndex={0} aria-label={tr('Politique de confidentialité et conditions d’utilisation', 'Privacy policy and terms of use')}>
          <h2>{tr('Politique de confidentialité', 'Privacy policy')}</h2>
          <PrivacyBody />
          <h2>{tr('Conditions d’utilisation', 'Terms of use')}</h2>
          <TermsBody />
          <p className="muted-text center">{tr('— Fin du document —', '— End of document —')}</p>
        </div>
        {!end && <p className="gate-hint">{tr('↓ Fais défiler jusqu’en bas pour continuer', '↓ Scroll to the bottom to continue')}</p>}
        <label className={`gate-check${end ? '' : ' off'}`}>
          <input type="checkbox" checked={ok} disabled={!end} onChange={(e) => setOk(e.target.checked)} />
          <span>{tr('J’ai lu et j’accepte la politique de confidentialité et les conditions d’utilisation.', 'I have read and accept the privacy policy and the terms of use.')}</span>
        </label>
        <button className="gold-btn wide" disabled={!(end && ok)} onClick={next}>{tr('Suivant →', 'Next →')}</button>
      </div>
    </div>
  );
}
