import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { bloxity } from './bloxity/bloxity.js';
import './index.css';
import { startResponsive } from './ui/responsive.js';
import { startSound } from './game/systems/Sound.js';

// fit the HUD and popups to this screen, and keep fitting them as it turns or resizes
startResponsive();
// the music and sound effects start on the first tap / click / key
startSound();

// Boxity: init once on boot and subscribe before anything else (see docs.bloxity.io "handshake").
bloxity.init();

createRoot(document.getElementById('root')).render(<App />);
