import React, { useEffect, useState } from 'react';
import { APP_NAME, taglineFor } from '../brand.js';
import { Img, LangToggle } from './ui.jsx';
import { useLang } from '../i18n.js';
import { PrivacyBody, TermsBody } from '../pages/Legal.jsx';

export const TERMS_KEY = 'orq_terms_v2';
export const termsAccepted = () => { try { return localStorage.getItem(TERMS_KEY) === '1'; } catch { return false; } };

const FLOATERS = ['?', '✦', '?', '★', '✦', '?', '★', '✦', '?', '✦'];

// Page de bienvenue : quelques secondes, puis elle disparaît toute seule (ou d'un toucher).
export function Splash({ onDone }) {
  const { lang, tr } = useLang();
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
      <div className="sp-floaters" aria-hidden="true">
        {FLOATERS.map((c, i) => <i key={i} style={{ left: `${6 + ((i * 37) % 88)}%`, animationDelay: `${(i % 5) * -1.3}s`, animationDuration: `${7 + (i % 4) * 1.6}s`, fontSize: 16 + (i % 3) * 10 }}>{c}</i>)}
      </div>
      <div className="sp-lang" onClick={(e) => e.stopPropagation()}><LangToggle /></div>
      <div className="sp-card">
        <div className="sp-hero">
          <Img name="mascotte-orqivana" alt="Mascotte ORQIVANA tenant une coupe" width={416} height={415} />
        </div>
        <div className="sp-title">
          <img className="sp-logo" src="/assets/logo-orqivana-rond.webp" alt="" width="132" height="132" draggable="false" />
          <h1 className="wordmark sr-only">{APP_NAME}</h1>
          <p className="tagline">{taglineFor(lang)}</p>
        </div>
        <div className="sp-cats" aria-hidden="true">
          {['culture-generale', 'afrique', 'europe', 'asie', 'ameriques', 'oceanie', 'sciences-technologies', 'sport', 'histoire-civilisations', 'crypto-web3'].map((c) => <img key={c} src={`/assets/${c}.webp`} alt="" draggable="false" />)}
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
