// The Trail Shop: the popup of the Trails stall in the Starting Place. An orange checkered title bar,
// which trail you wear, then a row of cards you scroll sideways: each trail's name and rarity, its 3D
// picture (a runner and its trail), its Strength multiplier and its button: the price (green when you
// can afford it, red when you can't), EQUIP once you own it, or EQUIPPED. Bought with your cash.

import { useEffect, useRef, useState } from 'react';
import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { AURA_SHOP, AURA_BY_ID } from '../game/systems/shopData.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);
const rc = (r) => RARITY_COLOR[r] || (r === 'Celestial' ? '#ff9ae8' : '#ffffff');

export default function GearShop({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const cash = ui.stats?.cash || 0;
  const owned = new Set(econ.auras || []);
  const equipped = econ.aura || '';
  const row = useRef(null);
  const [bar, setBar] = useState({ left: 0, width: 100 });
  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    setBar({ left: (el.scrollLeft / el.scrollWidth) * 100, width: (el.clientWidth / el.scrollWidth) * 100 });
  };
  useEffect(() => { onScroll(); window.addEventListener('resize', onScroll); return () => window.removeEventListener('resize', onScroll); }, []);
  const next = AURA_SHOP.find((it) => !owned.has(it.id));

  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="v2-pop trail2">
        <header className="v2-head orange"><h1>TRAIL SHOP</h1><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
        <div className="trail2-now">{equipped ? <>Equipped: <b style={{ color: rc(AURA_BY_ID[equipped]?.rarity) }}>{AURA_BY_ID[equipped]?.name}</b></> : 'No Trail Equipped'}</div>
        <div className="trail2-row" ref={row} onScroll={onScroll} onWheel={(e) => { if (row.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current.scrollLeft += e.deltaY; }}>
          {AURA_SHOP.map((it) => {
            const has = owned.has(it.id), on = equipped === it.id, can = cash >= it.price;
            return (
              <div key={it.id} className={`tcard ${on ? 'on' : ''}`} style={{ '--c1': it.bg[0], '--c2': it.bg[1], '--rc': rc(it.rarity) }}>
                <b className="t-name">{it.name}</b>
                <span className="t-rar">{it.rarity}</span>
                <div className="t-art"><i className="rays" /><I3 name={`trail:${it.colors[0]},${it.colors[it.colors.length - 1]}`} /></div>
                <div className="t-mult"><I3 name="dumbbell" className="xs" /><em>x{it.mult}</em> Strength{next === it && !has && <i className="t-arrow">⬇</i>}</div>
                {on ? <button type="button" className="v2-buy grey" disabled>EQUIPPED</button>
                  : has ? <button type="button" className="v2-buy blue" onClick={() => act('equipAura', it.id)}>EQUIP</button>
                    : <button type="button" className={`v2-buy ${can ? 'green' : 'red'}`} onClick={() => act('buyAura', it.id)}><I3 name="cash" className="xs" />${short(it.price)}</button>}
              </div>
            );
          })}
        </div>
        <div className="trail2-scroll"><i style={{ left: `${bar.left}%`, width: `${Math.max(10, bar.width)}%` }} /></div>
      </div>
    </div>
  );
}
