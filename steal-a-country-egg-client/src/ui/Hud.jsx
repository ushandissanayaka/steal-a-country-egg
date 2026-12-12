// The on-screen HUD, laid out like the reference video's:
//  - left: RANDOM COUNTRY (a mystery ball and its price), the Shop and Index buttons, Slow Mode
//  - right: the Eggs tile (eggs hatching in your frame) and the Countries tile (your country balls)
//  - bottom left: Strength and cash with their 3D icons, Friend Boost
//  - bottom middle: the guide's message, the hold-E button, and the hotbar: 1 the bat, 2 the trap
//    (with how many are left), then countries waiting in your bag
// Every icon is a little 3D model (icons3d.js). The popups: Shop, Country Index, Trail Shop, Christmas
// Shop, Sell Countries, Random Country; the Eggs and Countries panels slide out on the right. Stealing
// an egg home rains confetti; while a protector chases you the screen glows red.

import { useEffect, useRef, useState } from 'react';
import { useUi, uiStore } from './store.js';
import { bloxity } from '../bloxity/bloxity.js';
import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import Shop from './Shop.jsx';
import PetIndex from './PetIndex.jsx';
import { EggsPanel, CountriesPanel } from './SidePanels.jsx';
import { OfflineCash, PlaytimeGifts, DailyRewards } from './Rewards.jsx';
import GearShop from './GearShop.jsx';
import ChristmasShop from './ChristmasShop.jsx';
import SellShop from './SellShop.jsx';
import { petIcon } from './petIcons.js';
import { icon3d } from './icons3d.js';
import './hud.css';
import './popups.css';
import './fx3d.css';
import './v2.css';
import './daily.css';
import './popup3d.css';
import './responsive.css'; // last: fits everything to the screen

const fmt = (n) => {
  if (n >= 1e15) return `${(n / 1e15).toFixed(1)}Qa`;
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${Math.floor(n)}`;
};
export const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;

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
// Day or night, and how long until it changes (red and pulsing for the last 10 seconds)
// Bottom right, like the reference: the next one's sign and how long until it comes ("🌙 in 4m 20s").
function DayChip({ dn }) {
  if (!dn) return null;
  const m = Math.floor(dn.left / 60), s = dn.left % 60;
  const soon = dn.left <= 10;
  return (
    <div className={`day-chip ${dn.night ? 'night' : 'day'} ${soon ? 'soon' : ''}`} title={dn.night ? 'Day comes' : 'Night comes'}>
      <span className="dc-ico">{dn.night ? '☀️' : '🌙'}</span>
      <b className="dc-t">in {m ? `${m}m ` : ''}{s}s</b>
    </div>
  );
}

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

// Confetti over the whole screen: little coloured papers bursting up from the bottom corners and
// fluttering down. One canvas, about 3 seconds, then it stops drawing (nothing left running).
function Confetti({ at }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const g = cv.getContext('2d');
    const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
    const cols = ['#ff3a5a', '#ffd23a', '#3ad85a', '#3a9aff', '#c86aff', '#ff8a2a', '#ffffff', '#5affe8'];
    const fx = { Lite: 0.35, Low: 0.5, Medium: 0.75 }[uiStore.get().netStatus?.tier] ?? 1; // fewer pieces on slow devices
    const n = Math.round(Math.min(220, (W * H) / 7000) * fx);
    const bits = Array.from({ length: n }, (_, i) => {
      const left = i % 2 === 0;
      return {
        x: left ? -10 : W + 10, y: H * (0.55 + Math.random() * 0.4),
        vx: (left ? 1 : -1) * (4 + Math.random() * 9) * (W / 1200), vy: -(9 + Math.random() * 13) * (H / 800),
        w: 7 + Math.random() * 7, h: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        c: cols[i % cols.length], d: Math.random() * 0.4,
      };
    });
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, W, H);
      for (const b of bits) {
        if (t < b.d) continue;
        b.vy += 0.32 * (H / 800); b.vx *= 0.985; b.vy = Math.min(b.vy, 5);
        b.x += b.vx; b.y += b.vy; b.r += b.vr;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(t * 9 + b.r));
        g.globalAlpha = Math.max(0, Math.min(1, 3.6 - t));
        g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        g.restore();
      }
      if (t < 3.6) raf = requestAnimationFrame(step); else g.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [at]);
  return <canvas className="confetti" ref={ref} />;
}

// "EGG STOLEN!" (or "HATCHED!") across the screen, with confetti
function WinBanner({ win }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!win) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 3600);
    return () => clearTimeout(t);
  }, [win?.at]);
  if (!win || !show) return null;
  return (
    <>
      {!win.small && <Confetti at={win.at} />}
      <div className={`win-banner ${win.small ? 'small' : ''}`} key={win.at}>
        <b>{win.title}</b>
        <span style={{ color: win.color }}>{win.sub}</span>
        {win.rarity && <small style={{ color: win.color }}>{win.rarity}</small>}
      </div>
    </>
  );
}

// Random Country: a mystery ball from any stage you have reached, for cash
function RandomCountry({ ui, act, onClose }) {
  const price = ui.econ?.randomPrice || 15000;
  const can = (ui.stats?.cash || 0) >= price;
  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="v2-pop random-pop">
        <header className="v2-head dark"><h1>RANDOM COUNTRY</h1><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
        <div className="random-body">
          <div className="random-art"><I3 name="mystery" /><i className="rays" /></div>
          <p>A random <b>country ball</b> from any stage you have reached (up to Stage {ui.econ?.topZone || 1})!</p>
          <button type="button" className={`v2-buy big ${can ? 'green' : 'red'}`} onClick={() => act('buy', 'random')}><I3 name="cash" className="sm" />{formatMoney(price)}</button>
        </div>
      </div>
    </div>
  );
}

// What came out of a Crown Egg or a Random Country
function Opened({ opened }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!opened) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 4200);
    return () => clearTimeout(t);
  }, [opened?.at]);
  if (!opened || !show) return null;
  return (
    <div className="opened" key={opened.at} onClick={() => setShow(false)}>
      <b>YOU GOT</b>
      <div>{opened.pets.map((p, i) => (
        <span key={i} style={{ '--rc': RARITY_COLOR[p.rarity] || '#fff', animationDelay: `${i * 0.12}s` }}>
          <img src={petIcon(p.name)} alt="" /><em>{p.name}</em><small>{p.rarity}</small>
        </span>
      ))}</div>
    </div>
  );
}

export default function Hud({ onSlowMode, onBuyUpgrade, onCloseUpgrade, onTake, onTakeHold, onPlace, onTool, act }) {
  const ui = useUi();
  if (ui.phase !== 'playing') return null;
  const stats = ui.stats || {};
  const econ = ui.econ || {};
  const tools = ui.tools || { tool: '', traps: 3, max: 3, skin: 'wood' };
  const bag = ui.bag || [];
  const toggle = (popup) => open({ popup: ui.popup === popup ? null : popup });
  const incReady = (ui.incubating || []).filter((i) => i.left === 0).length;
  return (
    <div className="hud v2">
      <div className="hud-left">
        <button type="button" className="random-country" onClick={() => toggle('random')}>
          <span className="rc-title">RANDOM<br />COUNTRY</span>
          <span className="rc-ball"><I3 name="mystery" /></span>
          <span className="rc-price"><I3 name="cash" className="xs" />{formatMoney(econ.randomPrice || 15000).slice(1)}</span>
        </button>
        <button type="button" className="hud-btn2 shop" onClick={() => toggle('shop')}><I3 name="cart" />Shop</button>
        <button type="button" className="hud-btn2 index" onClick={() => toggle('index')}><I3 name="book" />Index{econ.unclaimed > 0 && <em>{econ.unclaimed}</em>}</button>
        <button type="button" className="hud-btn2 daily" onClick={() => toggle('daily')}><I3 name="gift" />Daily{ui.daily?.ready && <em>!</em>}</button>
        <button type="button" className={`slow2 ${ui.slowMode ? 'on' : ''}`} onClick={() => onSlowMode(!ui.slowMode)}>
          <span className="sw">{ui.slowMode ? 'ON' : 'OFF'}</span>Slow Mode
        </button>
      </div>

      <div className="hud-right">
        <button type="button" className={`tile2 eggs ${ui.panel === 'eggs' ? 'on' : ''}`} onClick={() => open({ panel: ui.panel === 'eggs' ? null : 'eggs' })}>
          <I3 name="egg" /><span>Eggs</span>{incReady > 0 && <em>{incReady}</em>}
        </button>
        <button type="button" className={`tile2 countries ${ui.panel === 'pets' ? 'on' : ''}`} onClick={() => open({ panel: ui.panel === 'pets' ? null : 'pets' })}>
          <I3 name="globe" /><span>Countries</span>
        </button>
      </div>

      <div className="hud-stats v2s">
        <div className="stat2 strength"><I3 name="fitness" /><b>{fmt(stats.strength || 0)}</b><small>x{stats.multiplier || 1}</small>
          {ui.strengthPop && <span className="stat-pop strength" key={ui.strengthPop.at}>+{fmt(ui.strengthPop.amount)} ⚡</span>}</div>
        <div className="stat2 cash"><I3 name="cash" /><b>${fmt(stats.cash || 0)}</b>{stats.income > 0 && <small className="income">+${fmt(stats.income)}/s</small>}
          {ui.cashPop && <span className="stat-pop cash" key={ui.cashPop.at}>+${fmt(ui.cashPop.amount)}</span>}</div>
        <button type="button" className="friend2" onClick={() => toggle('gifts')}><span className="plus">+</span><span>Friend Boost:<br />+{stats.friendBoost || 0}% (Money)</span></button>
      </div>

      <div className="hud-bottom">
        <GuideMsg g={ui.guide} />
        {ui.prompt && !ui.riding && !ui.prompt.at && (
          <button type="button" className={`take-btn ${ui.prompt.heavy ? 'heavy' : ''} ${ui.prompt.wait ? 'wait' : ''}`}
            onPointerDown={(e) => { if (ui.prompt.wait) return; e.currentTarget.setPointerCapture?.(e.pointerId); onTakeHold(true); }}
            onPointerUp={() => onTakeHold(false)} onPointerCancel={() => onTakeHold(false)} onContextMenu={(e) => e.preventDefault()}>
            <span className="take-ring" style={{ '--fill': ui.prompt.fill || 0 }}><kbd>{ui.prompt.key || '⏳'}</kbd></span>
            <span className="take-text"><b>{ui.prompt.verb}</b> {ui.prompt.title}{ui.prompt.need ? <small>💪 {fmt(ui.prompt.need)} needed</small> : null}</span>
          </button>
        )}
        {ui.riding && <button type="button" className="auto-swing get-off" onClick={onTake}><i>↩️</i>GET OFF</button>}
        <div className="hotbar v2h">
          <button type="button" className={`slot ${tools.tool === 'bat' ? 'sel' : ''}`} title="Bat: hit a player to steal their egg" onClick={() => onTool('bat')}>
            <sup>1</sup><I3 name={`bat:${tools.skin || 'wood'}`} />
          </button>
          <button type="button" className={`slot ${tools.tool === 'trap' ? 'sel' : ''} ${tools.traps ? '' : 'empty'}`} title="Trap: catches a player's leg" onClick={() => onTool('trap')}>
            <sup>2</sup><I3 name="trap" /><small>x{tools.traps ?? 0}</small>
            {tools.traps < tools.max && tools.regen != null && <i className="regen" style={{ '--k': tools.regen }} />}
          </button>
          {bag.slice(0, 6).map((b, i) => (
            <button type="button" key={b.uid} className={`slot pet ${b.titan ? 'titan' : ''}`} title={`${b.name} [${b.kg}KG] · ${b.rarity}`} onClick={() => onPlace(b.uid)}>
              <sup>{i + 3}</sup><img src={petIcon(b.name)} alt="" /><small>{b.kg}KG</small>
            </button>
          ))}
        </div>
      </div>

      {/* the hold-E prompt floating over the egg / pet: the ring round the key fills while you hold */}
      {ui.prompt?.at && !ui.riding && (
        <div className={`world-prompt ${ui.prompt.heavy ? 'heavy' : ''} ${ui.prompt.wait ? 'wait' : ''} ${ui.prompt.fill > 0 && !ui.prompt.wait ? 'holding' : ''}`}
          style={{ left: `${ui.prompt.at.x}%`, top: `${ui.prompt.at.y}%`, '--fill': ui.prompt.fill || 0 }}
          onPointerDown={(e) => { if (ui.prompt.wait) return; e.currentTarget.setPointerCapture?.(e.pointerId); onTakeHold(true); }}
          onPointerUp={() => onTakeHold(false)} onPointerCancel={() => onTakeHold(false)} onContextMenu={(e) => e.preventDefault()}>
          <span className="wp-ring"><span className="wp-key">{ui.prompt.key || '⏳'}</span></span>
          <span className="wp-text"><b>{ui.prompt.verb}</b>{ui.prompt.need ? <small>💪 {fmt(ui.prompt.need)}</small> : null}</span>
        </div>
      )}
      {ui.carrying && !ui.carrying.safe && <div className="carry-chip"><I3 name="egg" className="sm" />Run to the <b>Safe Zone</b>!</div>}
      {ui.objective && !ui.guide && <div className="hunt-objective">{ui.objective}</div>}
      {ui.chased && <div className="anger-tint" />}
      {ui.nightfall && Date.now() - ui.nightfall < 4000 && <div className="nightfall-fade" key={ui.nightfall} />}
      {(ui.riding || ui.chased) && <div className={`danger-edge ${ui.chased ? 'hot' : ''}`} />}
      {ui.smashed && Date.now() - ui.smashed < 1500 && <div className="smash-flash" key={ui.smashed} />}
      {ui.chased && <div className="chased">⚠ THE PROTECTOR IS AWAKE! RUN! ⚠</div>}
      {ui.reconnecting && <div className="reconnecting" role="status"><i />Reconnecting… your frame is safe</div>}
      <WinBanner win={ui.win} />
      <Opened opened={ui.opened} />
      <Toast toast={ui.toast} />
      <ProfileCard profile={ui.profile} />
      <NetChip s={ui.netStatus} />
      <DayChip dn={ui.dayNight} />
      <ZoneToast zone={ui.zone} />
      {ui.panel === 'eggs' && <EggsPanel ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.panel === 'pets' && <CountriesPanel ui={ui} act={act} onClose={() => open({ panel: null })} />}
      {ui.popup === 'shop' && <Shop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'index' && <PetIndex ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'aura' && <GearShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'xmas' && <ChristmasShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'sell' && <SellShop ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'random' && <RandomCountry ui={ui} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'gifts' && <PlaytimeGifts gifts={ui.gifts} act={act} onClose={() => open({ popup: null })} />}
      {ui.popup === 'daily' && !ui.offline && <DailyRewards daily={ui.daily} act={act} onClose={() => open({ popup: null })} />}
      {ui.offline && <OfflineCash offline={ui.offline} act={act} />}
      <UpgradePanel upgrade={ui.upgrade} onBuy={onBuyUpgrade} onClose={onCloseUpgrade} />
    </div>
  );
}
