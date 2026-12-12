// The two panels that slide out on the right, like the reference video's:
//  - Eggs (the green egg tile): the eggs hatching in your frame, each with its countdown (READY when
//    it can hatch), and Grow All, which pays cash to make them all ready now.
//  - Countries (the blue globe tile): "n/m Active", the country balls in your frame with Unequip, the
//    ones in your bag with Equip, "+1 Equip" to buy a slot and Equip Best.

import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { petIcon } from './petIcons.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function EggsPanel({ ui, act, onClose }) {
  const eggs = ui.incubating || [];
  const waiting = eggs.filter((e) => e.left > 0).length;
  const can = (ui.stats?.cash || 0) >= (ui.growPrice || 0);
  return (
    <div className="side2" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="side2-tab" onClick={onClose}>›</button>
      <div className="side2-box">
        <header className="v2-head grey"><h1>Eggs</h1></header>
        <div className="side2-top">
          <button type="button" className={`v2-buy ${waiting ? (can ? 'green' : 'red') : 'grey'}`} disabled={!waiting} onClick={() => act('growAll')}>
            Grow All{waiting ? <> · <I3 name="cash" className="xs" />${short(ui.growPrice || 0)}</> : ''}
          </button>
        </div>
        <div className="side2-body">
          {eggs.length === 0 && <p className="empty">No eggs on your plot yet!<br /><small>Steal an egg and put it in your frame.</small></p>}
          {eggs.map((e) => (
            <div key={e.uid} className={`egg-row ${e.left === 0 ? 'ready' : ''}`}>
              <I3 name={e.icon} className="egg-pic" />
              <div className="egg-info">
                <b style={{ color: RARITY_COLOR[e.rarity] || '#fff' }}>{e.name}</b>
                <small>${short(e.money)}/s</small>
                <span className="egg-bar"><i style={{ width: `${Math.max(0, 100 - (e.left / 30) * 100)}%` }} /></span>
              </div>
              <span className="egg-time">{e.left === 0 ? 'READY!' : mmss(e.left)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Row({ p, action, label, onClick }) {
  return (
    <div className="ball-row" style={{ '--rc': RARITY_COLOR[p.rarity] || '#fff' }}>
      <div className="ball-pic"><img src={petIcon(p.name)} alt="" />{p.titan && <em className="titan-tag">TITAN</em>}</div>
      <div className="ball-info"><b>{p.name}</b><span>${short(p.money)}/s</span></div>
      <button type="button" className={`v2-buy ${action === 'unequip' ? 'red' : 'green'}`} onClick={onClick}>{label}</button>
    </div>
  );
}

export function CountriesPanel({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const placed = ui.placedPets || [];
  const bag = ui.bag || [];
  const slots = econ.slots || 5;
  const can = (ui.stats?.cash || 0) >= (econ.slotPrice || 0);
  return (
    <div className="side2 wide" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="side2-tab" onClick={onClose}>›</button>
      <div className="side2-box">
        <header className="v2-head blue"><h1>{placed.length}/{slots} Active</h1></header>
        <div className="side2-body">
          {placed.map((p) => <Row key={p.uid} p={p} action="unequip" label="Unequip" onClick={() => act('unequip', p.uid)} />)}
          {bag.length > 0 && <div className="divider">In your bag</div>}
          {bag.map((p) => <Row key={p.uid} p={p} action="equip" label="Equip" onClick={() => act('equip', p.uid)} />)}
          {placed.length + bag.length === 0 && <p className="empty">No countries yet!<br /><small>Steal an egg and hatch it in your frame.</small></p>}
        </div>
        <div className="side2-foot">
          <button type="button" className="v2-buy blue" onClick={() => act('equipBest')}>Equip Best</button>
          <button type="button" className={`v2-buy ${can ? 'green' : 'red'}`} onClick={() => act('buy', 'slot')}><I3 name="cash" className="xs" />${short(econ.slotPrice || 0)} <b>+1 Equip</b></button>
        </div>
      </div>
    </div>
  );
}
