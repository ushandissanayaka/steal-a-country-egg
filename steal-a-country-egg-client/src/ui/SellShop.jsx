// Sell Countries: the popup of the Sell stall in the Starting Place. Your country balls (in your bag
// and in your frame) as cards to tick, sorted by weight or by value, Select All, the TOTAL they would
// sell for and SELL. Paid in cash.

import { useMemo, useState } from 'react';
import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { sellValue } from '../game/systems/shopData.js';
import { petIcon } from './petIcons.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);

export default function SellShop({ ui, act, onClose }) {
  const [sort, setSort] = useState('value');
  const [picked, setPicked] = useState(() => new Set());
  const all = useMemo(() => {
    const list = [...(ui.placedPets || []).map((p) => ({ ...p, active: true })), ...(ui.bag || [])];
    return list.sort((a, b) => (sort === 'weight' ? b.kg - a.kg : sellValue(b) - sellValue(a)));
  }, [ui.placedPets, ui.bag, sort]);
  const live = new Set(all.map((p) => p.uid));
  const sel = [...picked].filter((u) => live.has(u));
  const total = all.filter((p) => picked.has(p.uid)).reduce((a, p) => a + sellValue(p), 0);
  const toggle = (uid) => setPicked((s) => { const n = new Set(s); if (n.has(uid)) n.delete(uid); else n.add(uid); return n; });
  const allOn = all.length > 0 && sel.length === all.length;
  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="v2-pop sell2">
        <header className="v2-head green"><h1>SELL COUNTRIES</h1><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
        <div className="sell2-bar">
          <span>Sort By:</span>
          <button type="button" className={`chip ${sort === 'weight' ? 'on' : ''}`} onClick={() => setSort('weight')}>Weight</button>
          <button type="button" className={`chip ${sort === 'value' ? 'on' : ''}`} onClick={() => setSort('value')}>Value</button>
          <button type="button" className={`chip sel ${allOn ? 'on' : ''}`} onClick={() => setPicked(allOn ? new Set() : new Set(all.map((p) => p.uid)))}>{allOn ? 'Unselect All' : 'Select All'}</button>
        </div>
        <div className="sell2-grid">
          {all.length === 0 && <p className="empty">You have no countries to sell yet!</p>}
          {all.map((p) => (
            <button type="button" key={p.uid} className={`scard ${picked.has(p.uid) ? 'on' : ''}`} style={{ '--rc': RARITY_COLOR[p.rarity] || '#fff' }} onClick={() => toggle(p.uid)}>
              <i className="tick">{picked.has(p.uid) ? '✓' : ''}</i>
              {p.active && <em className="active">IN FRAME</em>}
              <img src={petIcon(p.name)} alt="" />
              <b>{p.name}</b>
              <small>{p.kg} KG</small>
              <span className="sval"><I3 name="cash" className="xs" />${short(sellValue(p))}</span>
            </button>
          ))}
        </div>
        <footer className="sell2-foot">
          <span className="total">TOTAL: <b><I3 name="cash" className="sm" />${short(total)}</b></span>
          <button type="button" className={`v2-buy big ${sel.length ? 'green' : 'grey'}`} disabled={!sel.length} onClick={() => { act('sell', sel); setPicked(new Set()); }}>SELL{sel.length ? ` (${sel.length})` : ''}</button>
        </footer>
      </div>
    </div>
  );
}
