import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Privacy, Terms } from './pages/Legal.jsx';
import './styles.css';
import { applyTheme } from './theme.js';

applyTheme();

// Filet de sécurité : si un écran plante, le joueur voit un message et un bouton, jamais une page vide.
class Safe extends React.Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { try { console.log('ui: erreur', e?.message); } catch { /* rien */ } }
  render() {
    if (!this.state.bad) return this.props.children;
    const en = (() => { try { return localStorage.getItem('orq_lang') === 'en'; } catch { return false; } })();
    return (
      <div className="game-shell"><div className="state" role="alert">
        <p>{en ? 'Something went wrong on this screen.' : 'Un problème est survenu sur cet écran.'}</p>
        <button className="gold-btn" onClick={() => window.location.reload()}>{en ? 'Reload' : 'Recharger la page'}</button>
      </div></div>
    );
  }
}

// Pages publiques (exigées par Pi) : accessibles sans connexion.
const path = window.location.pathname.replace(/\/+$/, '');
const Page = path === '/privacy' ? Privacy : path === '/terms' ? Terms : App;
createRoot(document.getElementById('root')).render(<Safe><Page /></Safe>);
