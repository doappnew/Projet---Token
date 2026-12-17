import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

// Classement du jour de la Course Moto (temps validés par le serveur).
export default function DailyBoard({ token, refreshKey }) {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/challenges/moto/board', { token }).then(setD).catch(() => setD(null)); }, [token, refreshKey]);
  if (!d) return null;
  return (
    <div className="mr-board">
      <small>🏆 Classement du jour · {d.finishers} arrivé{d.finishers > 1 ? 's' : ''}{d.myRank ? ` · ta place : ${d.myRank}` : ''}</small>
      {d.top.slice(0, 5).map((r) => (
        <div key={r.rank} className={r.me ? 'me' : ''}><span>{r.rank}.</span><b>{r.username}</b><em>{(r.ticks / 60).toFixed(1)} s</em></div>
      ))}
    </div>
  );
}
