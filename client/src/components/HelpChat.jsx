import React, { useEffect, useRef, useState } from 'react';
import { readToken } from '../api.js';
import { useLang } from '../i18n.js';

// Assistant d'aide : bulle flottante → fenêtre de discussion. La réponse arrive en continu, mot après mot.
export default function HelpChat({ token, inGame = false }) {
  const { tr, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState([]);
  const end = useRef(null);
  const abort = useRef(null);

  useEffect(() => {
    if (!open || sugg.length) return;
    fetch('/api/help/info', { headers: { Authorization: `Bearer ${token || readToken()}` } })
      .then((r) => r.json()).then((d) => setSugg(d.suggestions || [])).catch(() => {});
  }, [open, sugg.length, token]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, open]);
  useEffect(() => () => abort.current?.abort(), []);

  async function ask(q) {
    const message = (q ?? text).trim().slice(0, 400);
    if (!message || busy) return;
    const history = msgs.filter((m) => m.text).slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setText(''); setBusy(true);
    setMsgs((m) => [...m, { role: 'user', text: message }, { role: 'bot', text: '' }]);
    const ctl = new AbortController(); abort.current = ctl;
    const put = (t) => setMsgs((m) => { const c = m.slice(); c[c.length - 1] = { role: 'bot', text: t }; return c; });
    try {
      const r = await fetch('/api/help/ask', {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || readToken()}` },
        body: JSON.stringify({ message, lang, history }),
      });
      if (!r.ok) throw new Error(String(r.status));
      const reader = r.body?.getReader?.();
      if (!reader) { put(await r.text()); } else {
        const dec = new TextDecoder(); let acc = '';
        for (;;) { const { done, value } = await reader.read(); if (done) break; acc += dec.decode(value, { stream: true }); put(acc); }
        if (!acc) put(tr('Je n’ai pas pu répondre. Réessaie dans un instant.', 'I could not answer. Please try again in a moment.'));
      }
    } catch (e) {
      if (e.name !== 'AbortError') put(e.message === '429' ? tr('Doucement, un instant avant la prochaine question.', 'Easy, wait a moment before the next question.') : tr('Je n’ai pas pu répondre. Réessaie dans un instant.', 'I could not answer. Please try again in a moment.'));
    } finally { setBusy(false); }
  }

  return (
    <>
      {!open && <button className={`help-fab${inGame ? ' in-game' : ''}`} onClick={() => setOpen(true)} aria-label={tr('Ouvrir l’aide', 'Open help')}>💬<span>{tr('Aide', 'Help')}</span></button>}
      {open && (
        <div className="help-chat" role="dialog" aria-label={tr('Assistant d’aide', 'Help assistant')}>
          <div className="help-chat-head">
            <b>💬 {tr('Assistant ORQIVANA', 'ORQIVANA assistant')}</b>
            <button onClick={() => setOpen(false)} aria-label={tr('Fermer', 'Close')}>✕</button>
          </div>
          <div className="help-chat-body">
            <p className="help-bot">{tr('Salut ! Pose-moi une question sur le fonctionnement du jeu : QIVA, défis du jour, classement, temps…', 'Hi! Ask me anything about how the game works: QIVA, daily challenges, ranking, timer…')}</p>
            {!msgs.length && sugg.map((s) => <button key={s.fr} className="help-sugg" onClick={() => ask(tr(s.fr, s.en))}>{tr(s.fr, s.en)}</button>)}
            {msgs.map((m, i) => <p key={i} className={m.role === 'user' ? 'help-me' : 'help-bot'}>{m.text || '…'}</p>)}
            <div ref={end} />
          </div>
          <form className="help-chat-form" onSubmit={(e) => { e.preventDefault(); ask(); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder={tr('Ta question…', 'Your question…')} aria-label={tr('Ta question', 'Your question')} />
            <button className="gold-btn" disabled={busy || !text.trim()}>➤</button>
          </form>
        </div>
      )}
    </>
  );
}
