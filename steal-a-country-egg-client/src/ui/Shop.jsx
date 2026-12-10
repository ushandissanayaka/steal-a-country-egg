// The Shop, like the reference game's: a green title bar with a red ✕, a dark scrolling body with
// Game Passes, Strength Packs (the dumbbell upgrade and six packs), Money Packs, Potions and Codes,
// and the Passes / Strength / Money / Potions tabs down its right side that jump to each section.
// Everything is bought with the cash you earn in the game (Money Packs cost Strength).

import { useRef, useState } from 'react';
import { formatMoney } from '../shared/gameData.js';
import { PASSES, DUMBBELLS, STRENGTH_PACKS, MONEY_PACKS, POTIONS, POTION_MINUTES } from '../game/systems/shopData.js';
import { TabIcon, PassArt, DumbbellUpgradeArt, StrengthArt, MoneyArt, PotionArt, GiftIcon, CashIcon, FlexIcon } from './art.jsx';

const short = (n) => formatMoney(n).slice(1); // 1500000 -> 1.5M

function Price({ cash, strength, owned, onBuy, can }) {
  if (owned) return <button type="button" className="price owned" disabled>OWNED</button>;
  return (
    <button type="button" className={`price ${can ? '' : 'poor'}`} onClick={onBuy}>
      {strength ? <FlexIcon /> : <CashIcon />}
      {strength ? short(strength) : `$${short(cash)}`}
    </button>
  );
}

function Gift({ onGift }) {
  return <button type="button" className="gift" onClick={onGift} aria-label="Gift"><GiftIcon /></button>;
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Shop({ ui, act, onClose }) {
  const body = useRef(null);
  const refs = { passes: useRef(null), strength: useRef(null), money: useRef(null), potions: useRef(null) };
  const [code, setCode] = useState('');
  const econ = ui.econ || {};
  const stats = ui.stats || {};
  const cash = stats.cash || 0, strength = stats.strength || 0;
  const level = econ.dumbbell || 0;
  const from = DUMBBELLS[level], to = DUMBBELLS[level + 1];
  const jump = (k) => body.current?.scrollTo({ top: refs[k].current.offsetTop - 8, behavior: 'smooth' });

  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="popup shop">
        <header className="green"><h1>Shop</h1><button type="button" className="close" onClick={onClose}>✕</button></header>
        <div className="popup-body" ref={body}>
          <h2 ref={refs.passes} className="sec green">~Game Passes~</h2>
          <div className="grid two">
            {PASSES.map((p) => (
              <div key={p.id} className={`card pass ${p.theme}`}>
                <div className="pass-art"><PassArt kind={p.art} /></div>
                <div className="pass-text">
                  <b>{p.title}</b>
                  {p.line1 && <span>{p.line1}</span>}
                  <span>{p.line2.map((t, i) => (t === '2x' ? <em key={i}>{t}</em> : t))}</span>
                </div>
                <div className="buy-row"><Gift onGift={() => act('gift')} /><Price cash={p.price} owned={econ.passes?.[p.id]} can={cash >= p.price} onBuy={() => act('buy', 'pass', p.id)} /></div>
              </div>
            ))}
          </div>

          <h2 ref={refs.strength} className="sec blue">~Strength Packs~</h2>
          <div className="card dumbbell-up">
            <h3><span className="rainbow">UPGRADE</span> DUMBBELL!</h3>
            {to ? (
              <>
                <p>{to.name} <em>+{short(to.perRep)}</em>/rep</p>
                <DumbbellUpgradeArt from={from} to={to} />
                <div className="buy-row center"><Price cash={to.price} can={cash >= to.price} onBuy={() => act('buy', 'dumbbell')} /></div>
              </>
            ) : <p>Your dumbbell is maxed out! <em>+{short(from.perRep)}</em>/rep</p>}
          </div>
          <div className="grid three">
            {STRENGTH_PACKS.map((p) => (
              <div key={p.id} className="card pack blue">
                {p.tag && <i className={`tag ${p.tag.startsWith('BEST DEAL') ? 'gold' : ''}`}>{p.tag}</i>}
                <StrengthArt kind={p.art} />
                <b className="amount"><em>+{short(p.amount)}</em> STRENGTH</b>
                <div className="buy-row"><Gift onGift={() => act('gift')} /><Price cash={p.price} can={cash >= p.price} onBuy={() => act('buy', 'strength', p.id)} /></div>
              </div>
            ))}
          </div>

          <h2 ref={refs.money} className="sec green">~Money Packs~</h2>
          <p className="note">Trade your Strength for cash!</p>
          <div className="grid three money">
            {MONEY_PACKS.map((p) => (
              <div key={p.id} className={`card pack green ${p.wide ? 'wide' : ''}`}>
                <MoneyArt kind={p.art} />
                <b className="amount">${short(p.amount)}</b>
                <div className="buy-row"><Gift onGift={() => act('gift')} /><Price strength={p.strength} can={strength >= p.strength} onBuy={() => act('buy', 'money', p.id)} /></div>
              </div>
            ))}
          </div>

          <h2 ref={refs.potions} className="sec red">~Potions~</h2>
          <div className="grid three">
            {POTIONS.map((p) => {
              const left = econ.potions?.[p.id];
              return (
                <div key={p.id} className={`card potion ${p.theme}`}>
                  <i className="lasts">{left ? <>Active <em>{mmss(left)}</em></> : <>Lasts <em>{POTION_MINUTES}m</em></>}</i>
                  <PotionArt kind={p.id} />
                  <b className="amount"><em>x{p.mult}</em> {p.label}</b>
                  <div className="buy-row"><Gift onGift={() => act('gift')} /><Price cash={p.price} can={cash >= p.price} onBuy={() => act('buy', 'potion', p.id)} /></div>
                </div>
              );
            })}
          </div>

          <h2 className="sec gold">~Codes~</h2>
          <div className="card codes">
            <form onSubmit={(e) => { e.preventDefault(); act('redeem', code); setCode(''); }}>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="ENTER CODE" maxLength={24} />
              <button type="submit">REDEEM</button>
            </form>
            <p>New codes drop on X and Discord!</p>
          </div>
        </div>
      </div>
      <nav className="shop-tabs">
        {['passes', 'strength', 'money', 'potions'].map((k) => (
          <button type="button" key={k} onClick={() => jump(k)}><TabIcon kind={k} /><span>{k[0].toUpperCase() + k.slice(1)}</span></button>
        ))}
      </nav>
    </div>
  );
}
