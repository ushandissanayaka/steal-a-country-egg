// The on-screen HUD: Shop / Index buttons and the Slow Mode switch on the left, strength and cash at
// the bottom left, the Auto Swing button and the hotbar at the bottom middle, the eggs and pets
// buttons on the right, and the zone name when you walk into a new zone.

import { useEffect, useState } from 'react';
import { useUi } from './store.js';
import { uiStore } from './store.js';
import { bloxity } from '../bloxity/bloxity.js';
import Shop from './Shop.jsx';
import PetIndex from './PetIndex.jsx';
import { GrowingEggs, PetsPanel } from './SidePanels.jsx';
import { OfflineCash, PlaytimeGifts, GiftButton } from './Rewards.jsx';
import { petIcon } from './petIcons.js';
import { CartIcon, IndexBookIcon, EggIcon, PawIcon } from './art.jsx';
import './hud.css';
import './popups.css';
import './fx3d.css';
import GearShop from './GearShop.jsx';

// The lighting that gives every icon its 3D look: a soft bevel lit from the top left (a specular
// highlight on the rounded edges) and an extruded dark edge underneath with a soft shadow.
function Fx3dDefs() {
  return (
    <svg className="fx-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <filter id="fx3d" x="-25%" y="-25%" width="150%" height="160%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="4.5" specularConstant="0.95" specularExponent="18" lightingColor="#ffffff" result="spec">
            <feDistantLight azimuth="225" elevation="52" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.7" k4="0" result="lit" />
          <feOffset in="SourceAlpha" dy="3.5" result="edgeOff" />
          <feFlood floodColor="#16131f" floodOpacity="0.85" />
          <feComposite in2="edgeOff" operator="in" result="edge" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="soft" />
          <feOffset in="soft" dy="7" result="softOff" />
          <feFlood floodColor="#000000" floodOpacity="0.35" />
          <feComposite in2="softOff" operator="in" result="shadow" />
          <feMerge><feMergeNode in="shadow" /><feMergeNode in="edge" /><feMergeNode in="lit" /></feMerge>
        </filter>
      </defs>
    </svg>
  );
}

const fmt = (n) => {
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${Math.floor(n)}`;
};

function ZoneToast({ zone }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!zone) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 3500);
    return () => clearTimeout(t);
  }, [zone?.at]);
  if (!zone || !show) return null;
  return (
    <div className="zone-toast" key={zone.at}>
      <small>ZONE {zone.id}</small>
      <b>{zone.name.toUpperCase()}</b>
      {zone.strength > 0 && <span>Recommended: 💪 {fmt(zone.strength)} Strength</span>}
    </div>
  );
}

// The window an upgrade board opens: what the next level gives, its price and a buy button.
function UpgradePanel({ upgrade, onBuy, onClose }) {
  if (!upgrade) return null;
  return (
    <div className="upgrade-panel" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="close" onClick={onClose} aria-label="Close">✕</button>
      <h2>{upgrade.title}</h2>
      {upgrade.max
        ? <div className="levels"><span className="next">Level {upgrade.level} · MAX</span></div>
        : <div className="levels"><span>Level {upgrade.level}</span><b>➜</b><span className="next">Level {upgrade.level + 1}</span></div>}
      <p>{upgrade.perk}</p>
      {!upgrade.max && <button type="button" className="buy" onClick={onBuy}>💵 ${fmt(upgrade.cost)}</button>}
      {upgrade.error && <div className="error">{upgrade.error}</div>}
    </div>
  );
}

// A message that shows for a few seconds (pet collected, caught, frame full...).
function Toast({ toast }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!toast) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 2600);
    return () => clearTimeout(t);
  }, [toast?.at]);
  if (!toast || !show) return null;
  return <div className="hud-toast" key={toast.at} style={{ color: toast.color }}>{toast.text}</div>;
}

const open = (patch) => uiStore.set(patch);

// The card at the top right: your picture, your name, the speaker (Boxity's master volume) and Gems.
function ProfileCard({ profile }) {
  if (!profile) return null;
  return (
    <div className="profile-card">
      <img src={profile.pfp} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      <b>{profile.name}</b>
      <button type="button" className="mute" onClick={() => bloxity.setMuted(!profile.muted)} aria-label={profile.muted ? 'Unmute' : 'Mute'}>
        {profile.muted ? '🔇' : '🔈'}
      </button>
      <span className="sep" />
      <svg viewBox="0 0 24 24" className="gem"><path d="M12 2 L21 7 V17 L12 22 L3 17 V7 Z" fill="#3a8fff" stroke="#9ad8ff" strokeWidth="2" /><path d="M12 7 L16.5 9.5 V14.5 L12 17 L7.5 14.5 V9.5 Z" fill="#7ac4ff" /></svg>
      <em>{Math.floor(profile.gems || 0).toLocaleString()}</em>
    </div>
  );
}

// Under the profile card: the signal (bars and ping), the frame rate and the graphics tier the
// game picked for this device right now.
function NetChip({ s }) {
  if (!s) return null;
  const col = s.bars >= 3 ? '#5ff04a' : s.bars === 2 ? '#ffd23a' : '#ff5a4a';
  return (
    <div className="net-chip" title={`Signal ${s.bars}/4 · ${s.fps} FPS · ${s.tier} graphics`}>
      <span className="bars">{[1, 2, 3, 4].map((b) => <i key={b} style={{ height: 4 + b * 3, background: b <= s.bars ? col : 'rgba(255,255,255,0.22)' }} />)}</span>
      {s.ping > 0 && <span>{s.ping}ms</span>}
      <span>{s.fps} FPS</span>
      <span className="tier">{s.tier}</span>
    </div>
  );
}

// The guide's message at the bottom of the screen: what to do next (the tutorial's step, a click /
// tap hint, a key, or a progress bar while lifting).
function GuideMsg({ g }) {
  if (!g) return null;
  return (
    <div className={`guide-msg ${g.tutorial ? 'tut' : ''}`} key={g.text}>
      {g.tutorial && <span className="guide-step">{g.step + 1}/{g.of}</span>}
      {g.cursor && <span className={`guide-cursor ${g.cursor}`} aria-hidden="true">{g.cursor === 'tap' ? '👆' : <CursorIcon />}</span>}
      <span className="guide-text">
        <b>{g.key ? <>{g.text.split(g.key)[0]}<kbd>{g.key}</kbd>{g.text.split(g.key).slice(1).join(g.key)}</> : g.text}</b>
        {g.sub && <small>{g.sub}</small>}
        {g.progress != null && <i className="guide-bar"><i style={{ width: `${Math.round(g.progress * 100)}%` }} /></i>}
      </span>
    </div>
  );
}

function CursorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="34" height="34"><path d="M5 2 L5 19 L9.5 14.8 L12.6 21.5 L15.4 20.2 L12.3 13.6 L18.5 13.6 Z" fill="#fff" stroke="#16131f" strokeWidth="1.8" strokeLinejoin="round" /></svg>
  );
}

export default function Hud({ onSlowMode, onAutoSwing, onSwing, onBuyUpgrade, onCloseUpgrade, onTake, onTakeHold, onPlace, act }) {
  const ui = useUi();
  if (ui.phase !== 'playing') return null;
  const stats = ui.stats || {};
  // the hammer in slot 1, then the pets you have brought back, waiting to go in your frame
  const bag = ui.bag || [];
  const hotbar = [{ key: 1, icon: '🔨', label: '', hammer: true }, ...bag.map((b, i) => ({ key: i + 2, icon: b.icon, label: `${b.kg}KG`, pet: b }))];
  while (hotbar.length < 4) hotbar.push({ key: hotbar.length + 1, icon: '', label: '' });
  return (
    <div className="hud">
      <Fx3dDefs />
      <div className="hud-left">
        <button type="button" className="hud-btn shop" onClick={() => open({ popup: ui.popup === 'shop' ? null : 'shop' })}><CartIcon />Shop<em>!</em></button>
        <button type="button" className="hud-btn index" onClick={() => open({ popup: ui.popup === 'index' ? null : 'index' })}><IndexBookIcon />Index{ui.econ?.unclaimed > 0 && <em>{ui.econ.unclaimed}</em>}</button>
        <button type="button" className={`slow-mode ${ui.slowMode ? 'on' : ''}`} onClick={() => onSlowMode(!ui.slowMode)}>
          <span className="switch"><span /></span>Slow Mode
        </button>
      </div>

      <div className="hud-right">
        <button type="button" className="side-btn eggs" aria-label="Eggs" onClick={() => open({ panel: ui.panel === 'eggs' ? null : 'eggs' })}><EggIcon /></button>
        <button type="button" className="side-btn pets" aria-label="Pets" onClick={() => open({ panel: ui.panel === 'pets' ? null : 'pets' })}><PawIcon /></button>
        <GiftButton gifts={ui.gifts} onOpen={() => open({ popup: ui.popup === 'gifts' ? null : 'gifts' })} />
      </div>

      <div className="hud-stats">
        <div className="stat strength"><i>💪</i>{fmt(stats.strength || 0)} <small>(x{stats.multiplier || 1})</small>
          {ui.strengthPop && <span className="stat-pop strength" key={ui.strengthPop.at}>+{fmt(ui.strengthPop.amount)}</span>}</div>
        <div className="stat cash"><i>💵</i>${fmt(stats.cash || 0)}{stats.income > 0 && <small className="income">+${fmt(stats.income)}/s</small>}
          {ui.cashPop && <span className="stat-pop cash" key={ui.cashPop.at}>+${fmt(ui.cashPop.amount)}</span>}</div>
        <div className="friend-boost">Friend Boost: +{stats.friendBoost || 0}%</div>
      </div>

      <div className="hud-bottom">
        <GuideMsg g={ui.guide} />
        {ui.prompt && !ui.riding && (
          <button type="button" className={`take-btn ${ui.prompt.heavy ? 'heavy' : ''}`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); onTakeHold(true); }}
            onPointerUp={() => onTakeHold(false)} onPointerCancel={() => onTakeHold(false)} onContextMenu={(e) => e.preventDefault()}>
            <span className="take-ring" style={{ '--fill': ui.prompt.fill || 0 }}><kbd>{ui.prompt.key}</kbd></span>
            <span className="take-text"><b>{ui.prompt.verb}</b> {ui.prompt.title}<small>💪 {fmt(ui.prompt.need || 0)} needed</small></span>
          </button>
        )}
        {ui.riding ? (
          <button type="button" className="auto-swing get-off" onClick={onTake}><i>↩️</i>GET OFF</button>
        ) : (
          <button type="button" className={`auto-swing ${ui.autoSwing ? 'on' : ''}`} onClick={onAutoSwing}>
            <i>🔨</i>Auto Swing
          </button>
        )}
        <div className="hotbar">
          {hotbar.map((s) => (
            <button type="button" key={s.key} className={`slot ${s.pet ? 'pet' : ''} ${s.pet?.titan ? 'titan' : ''}`} title={s.pet ? `${s.pet.name} [${s.pet.kg}KG] · ${s.pet.rarity}` : ''}
              onClick={s.hammer ? onSwing : s.pet ? () => onPlace(s.pet.uid) : undefined}>
              <sup>{s.key}</sup>{s.pet ? <img src={petIcon(s.pet.name)} alt="" /> : <i>{s.icon}</i>}{s.label && <small>{s.label}</small>}{s.pet?.titan && <em className="titan-tag">TITAN</em>}
            </button>
          ))}
        </div>
      </div>

      {ui.objective && !ui.guide && <div className="hunt-objective">{ui.objective}</div>}
      {(ui.riding || ui.chased) && <div className={`danger-edge ${ui.chased ? 'hot' : ''}`} />}
      {ui.smashed && Date.now() - ui.smashed < 1500 && <div className="smash-flash" key={ui.smashed} />}
      {ui.chased && <div className="chased">⚠ THE GUARDIAN IS CHASING YOU! ⚠</div>}
      <Toast toast={ui.toast} />
      <ProfileCard profile={ui.profile} />
      <NetChip s={ui.netStatus} />
      <ZoneToast zone={ui.zone} />
      {ui.panel === 'eggs' && <GrowingEggs ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.panel === 'pets' && <PetsPanel ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.popup === 'shop' && <Shop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'index' && <PetIndex ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'hammer' && <GearShop kind="hammer" ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'aura' && <GearShop kind="aura" ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'gifts' && <PlaytimeGifts gifts={ui.gifts} act={act} onClose={() => open({ popup: null })} />}
      {ui.offline && <OfflineCash offline={ui.offline} act={act} />}
      <UpgradePanel upgrade={ui.upgrade} onBuy={onBuyUpgrade} onClose={onCloseUpgrade} />
    </div>
  );
}
