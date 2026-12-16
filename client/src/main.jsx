import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Privacy, Terms } from './pages/Legal.jsx';
import './styles.css';

// Pages publiques (exigées par Pi) : accessibles sans connexion.
const path = window.location.pathname.replace(/\/+$/, '');
const Page = path === '/privacy' ? Privacy : path === '/terms' ? Terms : App;
createRoot(document.getElementById('root')).render(<Page />);
