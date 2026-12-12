// Fits the HUD and the popups to any screen: phones (either way up), tablets and small windows.
//
// It measures the screen and sets, on <html>:
//   --ui     how big the HUD's buttons are
//   --pop    how big the popups are (always small enough to fit whole on the screen)
//   --touch  how big the joystick and the touch buttons are
//   --safe-top / --safe-left / --safe-right  room kept for notches and Boxity's toolbar
// and the classes "touch" (a touch screen) and "portrait" / "landscape". mobile.css lays the screen
// out from these, so nothing overlaps and nothing runs off the edge.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const isTouch = () => typeof window !== 'undefined'
  && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0);

function fit() {
  const vv = window.visualViewport;
  const w = Math.round(vv?.width || window.innerWidth), h = Math.round(vv?.height || window.innerHeight);
  const touch = isTouch();
  const portrait = h > w;
  let ui, pop;
  if (!touch) { ui = clamp(Math.min(w / 1400, h / 820), 0.55, 1); pop = clamp(Math.min(w / 1000, h / 700), 0.5, 1); }
  else if (portrait) { ui = clamp(Math.min(w / 720, h / 1400), 0.45, 0.9); pop = clamp(Math.min(w / 600, h / 1000), 0.42, 1); }
  else { ui = clamp(Math.min(w / 1500, h / 760), 0.45, 0.9); pop = clamp(Math.min(w / 900, h / 600), 0.42, 1); }
  const t = clamp(Math.min(w, h) / 520, 0.62, 1);
  const root = document.documentElement;
  root.style.setProperty('--ui', ui.toFixed(3));
  root.style.setProperty('--pop', pop.toFixed(3));
  root.style.setProperty('--touch', t.toFixed(3));
  root.style.setProperty('--vw', `${w}px`);
  root.style.setProperty('--vh', `${h}px`);
  root.classList.toggle('touch', touch);
  root.classList.toggle('portrait', portrait);
  root.classList.toggle('landscape', !portrait);
  measure();
}

// the left button column's height (unscaled): on upright phones the stats go right under it
function measure() {
  const el = document.querySelector('.hud-left');
  if (!el) return;
  const h = el.offsetHeight + 'px';
  if (h !== measure.last) { measure.last = h; document.documentElement.style.setProperty('--left-h', h); }
}

export function startResponsive() {
  fit();
  let raf = 0;
  const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
  window.addEventListener('resize', again);
  window.addEventListener('orientationchange', () => setTimeout(fit, 250)); // some phones report the new size late
  window.visualViewport?.addEventListener('resize', again);
  setInterval(measure, 1000); // the HUD appears (and changes) after the page loads
}
