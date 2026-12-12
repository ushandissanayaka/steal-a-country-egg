// The Shop, laid out like the reference video's: a magenta checkered title bar with a red X, an olive
// body that scrolls through Server Luck, the limited Crown Egg, Packs, the Strength Multiplier,
// Game Passes, Strength packs, Money packs and Codes; on the right the tabs (Packs, Passes,
// Strength, Money) jump to their section. Everything is bought with the cash you earn in the game
// (Money packs trade Strength for cash). Every picture is a 3D model.

import { useEffect, useRef, useState } from 'react';
import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { PASSES, STRENGTH_MULT, LUCK, PACKS, CROWN_EGG, STRENGTH_PACKS, MONEY_PACKS } from '../game/systems/shopData.js';
import { ZONE_PETS } from '../game/entities/Pets.js';
import { petIcon } from './petIcons.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return d > 0 ? `${d}d ${p(h)}:${p(m)}:${p(x)}` : `${p(h)}:${p(m)}:${p(x)}`;
};

// a price button: green when you can afford it, red when you can't
function Buy({ price, strength, can, onClick, label, owned }) {
  if (owned) return <button type="button" className="v2-buy grey" disabled>OWNED</button>;
  return (
    <button type="button" className={`v2-buy ${can ? 'green' : 'red'}`} onClick={onClick}>
      {strength ? <I3 name="dumbbell" className="xs" /> : <I3 name="cash" className="xs" />}
      {label || (strength ? short(strength) : `$${short(price)}`)}
    </button>
  );
}

function SectionTitle({ id, children }) { return <div className="shop-sec" id={`shop-${id}`}><i /><b>{children}</b><i /></div>; }

const PASS_TEXT = {
  cash: 'Earn twice the money from every country!',
  luck: 'Every egg you hatch rolls twice: the rarer wins!',
  goldbat: 'A golden bat: hit from further away!',
  megatrap: '5 traps that hold for 6 seconds!',
};
const PASS_ICON = { cash: 'money:3', luck: 'clover', goldbat: 'bat:gold', megatrap: 'trap' };

export default function Shop({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const cash = ui.stats?.cash || 0, strength = ui.stats?.strength || 0;
  const passes = econ.passes || {};
  const luckLeft = econ.potions?.luck || 0;
  const body = useRef(null);
  const [now, setNow] = useState(Date.now());
  const [code, setCode] = useState('');
  const [tab, setTab] = useState('packs');
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const jump = (id) => {
    setTab(id);
    const el = body.current?.querySelector(`#shop-${id}`);
    if (el) body.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' });
  };
  const crownLeft = CROWN_EGG.ends - now;
  const sample = (zone) => (ZONE_PETS[zone] || ZONE_PETS[1])[0].name;

  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="v2-shop-wrap">
        <div className="v2-pop shop2">
          <header className="v2-head magenta"><h1>SHOP</h1><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
          <div className="shop2-body" ref={body}>
            {/* Server Luck */}
            <div className="card luck">
              <I3 name="clover" className="bg-art" />
              <div className="luck-top"><b className="c-title">SERVER LUCK!</b><span className={`luck-state ${luckLeft > 0 ? 'on' : ''}`}>{luckLeft > 0 ? `ACTIVE ${clock(luckLeft * 1000).slice(3)}` : 'NOT ACTIVE'}</span></div>
              <small className="c-sub">Current: x{luckLeft > 0 || passes.luck ? 2 : 1}</small>
              <div className="luck-mid"><span>x1</span><i className="arrow" /><span className="x2">x2</span></div>
              <div className="luck-foot"><small>+{LUCK.minutes} min, every egg rolls twice!</small><Buy price={LUCK.price} can={cash >= LUCK.price} onClick={() => act('buy', 'luck')} /></div>
            </div>

            {/* Crown Egg */}
            <div className="card crown">
              <div className="crown-top"><span className="new">New!</span><b className="c-title gold">CROWN EGG</b><span className="timer">{crownLeft > 0 ? clock(crownLeft) : 'ENDED'}</span></div>
              <b className="limited">Limited Time!</b>
              <div className="crown-row">
                <I3 name="kingegg" className="crown-egg" />
                <div className="odds">
                  {CROWN_EGG.pool.map((p) => (
                    <div key={p.zone} className="odd" style={{ '--rc': RARITY_COLOR[(ZONE_PETS[p.zone] || [])[0]?.rarity] || '#fff' }}>
                      <img src={petIcon(sample(p.zone))} alt="" /><b>{p.chance}%</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="crown-buys">
                {CROWN_EGG.buys.map((b) => (
                  <div key={b.n} className="cb"><I3 name="gift" className="gift" /><Buy price={b.price} can={cash >= b.price} onClick={() => act('buyCrown', b.n)} /><small>{b.label}</small></div>
                ))}
              </div>
            </div>

            <SectionTitle id="packs">PACKS</SectionTitle>
            {PACKS.map((p) => {
              const done = p.once && passes[`pack_${p.id}`];
              return (
                <div key={p.id} className={`card pack ${p.theme}`}>
                  <b className="c-title">{p.title}</b><small className="tag">{p.tag}</small>
                  <div className="pack-row">
                    <div className="pack-items">
                      <span className="pi"><img src={petIcon(sample(p.pet.zone))} alt="" /><small>{p.pet.rarity} Country</small></span>
                      <span className="pi"><I3 name="money:2" /><small>{p.boost.label} {p.boost.mins}m</small></span>
                      <span className="pi"><I3 name="strength:3" /><small>+{short(p.strength)}</small></span>
                    </div>
                    <div className="pack-buy"><I3 name="gift" className="gift" /><Buy price={p.price} can={cash >= p.price} owned={done} onClick={() => act('buy', 'pack', p.id)} /></div>
                  </div>
                </div>
              );
            })}

            <div className="card mult">
              <I3 name="strength:2" className="side-art" />
              <div><b className="c-title">STRENGTH MULTIPLIER</b><small className="c-sub">PERMANENT! Every bit of Strength you get is doubled</small></div>
              <div className="mult-x">x2</div>
              <Buy price={STRENGTH_MULT.price} can={cash >= STRENGTH_MULT.price} owned={passes.strength} onClick={() => act('buy', 'mult')} />
            </div>

            <SectionTitle id="passes">GAMEPASSES</SectionTitle>
            <div className="grid2">
              {PASSES.map((p) => (
                <div key={p.id} className={`card pass ${p.theme}`}>
                  <I3 name={PASS_ICON[p.id]} className="pass-art" />
                  <b className="c-title">{p.title}</b>
                  <small className="c-sub">{PASS_TEXT[p.id]}</small>
                  <Buy price={p.price} can={cash >= p.price} owned={passes[p.id]} onClick={() => act('buy', 'pass', p.id)} />
                </div>
              ))}
            </div>

            <SectionTitle id="strength">STRENGTH</SectionTitle>
            <div className="grid3">
              {STRENGTH_PACKS.map((p) => (
                <div key={p.id} className="card tile blue">
                  <I3 name={`strength:${p.art}`} className="tile-art" />
                  <b className="tile-amt">+{short(p.amount)} STRENGTH</b>
                  <div className="tile-buy"><I3 name="gift" className="gift" /><Buy price={p.price} can={cash >= p.price} onClick={() => act('buy', 'strength', p.id)} /></div>
                </div>
              ))}
            </div>

            <SectionTitle id="money">MONEY</SectionTitle>
            <div className="grid3">
              {MONEY_PACKS.map((p) => (
                <div key={p.id} className="card tile gold">
                  <I3 name={`money:${p.art}`} className="tile-art" />
                  <b className="tile-amt">+${short(p.amount)}</b>
                  <div className="tile-buy"><I3 name="gift" className="gift" /><Buy strength={p.strength} can={strength >= p.strength} onClick={() => act('buy', 'money', p.id)} /></div>
                </div>
              ))}
            </div>

            <SectionTitle id="codes">CODES</SectionTitle>
            <div className="card codes">
              <I3 name="gift" className="codes-art" />
              <div className="codes-main">
                <b className="c-title">Know a secret code?</b>
                <small className="c-sub">Type it in for free gifts!</small>
                <form onSubmit={(e) => { e.preventDefault(); act('redeem', code); setCode(''); }}>
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Type code here" onKeyDown={(e) => e.stopPropagation()} />
                  <button type="submit" className="v2-buy green">Redeem</button>
                </form>
                <small className="once">One use per player!</small>
              </div>
            </div>
          </div>
        </div>
        <nav className="shop-tabs">
          {[['packs', 'pin', 'PACKS'], ['passes', 'crown', 'PASSES'], ['strength', 'strength:1', 'STRENGTH'], ['money', 'money:1', 'MONEY']].map(([id, icon, label]) => (
            <button type="button" key={id} className={`stab ${id} ${tab === id ? 'on' : ''}`} onClick={() => jump(id)}><I3 name={icon} /><b>{label}</b></button>
          ))}
        </nav>
      </div>
    </div>
  );
}
