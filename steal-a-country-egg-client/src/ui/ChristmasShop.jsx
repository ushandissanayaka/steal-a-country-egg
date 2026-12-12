// The Christmas Shop: the popup of the Christmas stall in the Starting Place. A red title bar hung
// with holly, and six cards: 2X Money, 2X Strength, the King Egg, a Random Country, the Golden Bat and
// Mega Traps, each with its 3D picture and a price button. Bought with your cash.

import { formatMoney } from '../shared/gameData.js';
import { CHRISTMAS } from '../game/systems/shopData.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);
const ICON = { cash: 'money:2', dumbbell: 'strength:2', kingegg: 'kingegg', mystery: 'mystery', goldbat: 'bat:gold', trap: 'trap' };

function Holly({ x }) {
  return (
    <svg className="holly" style={{ left: x }} viewBox="0 0 60 30" aria-hidden="true">
      <path d="M30 15 C20 2 8 6 2 10 C8 12 8 18 4 22 C14 22 22 20 30 15 Z" fill="#1f8a3a" stroke="#0a3a1a" strokeWidth="1.5" />
      <path d="M30 15 C40 2 52 6 58 10 C52 12 52 18 56 22 C46 22 38 20 30 15 Z" fill="#2aa84a" stroke="#0a3a1a" strokeWidth="1.5" />
      <circle cx="27" cy="17" r="4" fill="#e8202a" stroke="#5a0a0a" /><circle cx="33" cy="18" r="4" fill="#ff3a3a" stroke="#5a0a0a" /><circle cx="30" cy="12" r="4" fill="#e8202a" stroke="#5a0a0a" />
    </svg>
  );
}

export default function ChristmasShop({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const cash = ui.stats?.cash || 0;
  const passes = econ.passes || {};
  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="v2-pop xmas2">
        <header className="v2-head red"><Holly x="4%" /><h1>CHRISTMAS SHOP</h1><Holly x="70%" /><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
        <div className="xmas2-grid">
          {CHRISTMAS.map((it) => {
            const price = it.kind === 'random' ? econ.randomPrice || 15000 : it.price;
            const owned = it.kind === 'pass' && passes[it.id];
            const can = cash >= price;
            return (
              <div key={it.id} className={`xcard ${it.kind}`}>
                <div className="x-art"><i className="snow" /><I3 name={ICON[it.icon] || it.icon} /></div>
                <b className="x-title">{it.title}</b>
                <small className="x-note">{it.note || (it.kind === 'random' ? 'A random country!' : it.kind === 'crown' ? 'Opens a rare country!' : '')}</small>
                {owned ? <button type="button" className="v2-buy grey" disabled>OWNED</button>
                  : <button type="button" className={`v2-buy ${can ? 'green' : 'red'}`} onClick={() => act('buy', 'xmas', it.id)}><I3 name="cash" className="xs" />${short(price)}</button>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
