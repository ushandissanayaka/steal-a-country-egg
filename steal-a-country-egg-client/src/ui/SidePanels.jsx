// The two panels that slide out on the right, like the reference game's:
//  - Growing Eggs (the egg button): eggs growing from merges, with Grow All.
//  - Pets (the paw button): "n/m Active", your pets in your frame with Unequip, a "+1 Equip" to buy a
//    slot, the pets in your bag with Equip, and Equip Best.

import { formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { petIcon } from './petIcons.js';

export function GrowingEggs({ ui, act, onClose }) {
  const growing = ui.growing || [];
  return (
    <div className="side-panel eggs" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="panel-close" onClick={onClose}>›</button>
      <div className="panel-box">
        <header><b>Growing Eggs</b><button type="button" className="mini" onClick={() => act('growAll')}>Grow All</button></header>
        <div className="panel-body">
          {growing.length === 0 && <p className="empty">No eggs growing!<br />Merge 3 of the same pets at the Animal Merger</p>}
        </div>
      </div>
    </div>
  );
}

function Row({ p, action, label, onClick }) {
  return (
    <div className="pet-row">
      <div className={`pet-pic ${p.titan ? 'titan' : ''}`}><img src={petIcon(p.name)} alt="" /><small>{p.kg}KG</small>{p.titan && <em className="titan-tag">TITAN</em>}</div>
      <div className="pet-info">
        <b style={{ color: RARITY_COLOR[p.rarity] }}>{p.name}</b>
        <span>({formatMoney(p.money)}/s)</span>
      </div>
      <button type="button" className={action} onClick={onClick}>{label}</button>
    </div>
  );
}

export function PetsPanel({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const placed = ui.placedPets || [];
  const bag = ui.bag || [];
  const slots = econ.slots || 5;
  return (
    <div className="side-panel pets" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="panel-close" onClick={onClose}>›</button>
      <div className="panel-box">
        <header>
          <b>{placed.length}/{slots} Active</b>
          <button type="button" className="mini grey" onClick={() => act('buy', 'slot')}>+1 Equip [${formatMoney(econ.slotPrice || 0).slice(1)}]</button>
        </header>
        <div className="panel-body wood">
          {placed.map((p) => <Row key={p.uid} p={p} action="unequip" label="Unequip" onClick={() => act('unequip', p.uid)} />)}
          {bag.length > 0 && <div className="divider">In your bag</div>}
          {bag.map((p) => <Row key={p.uid} p={p} action="equip" label="Equip" onClick={() => act('equip', p.uid)} />)}
          {placed.length + bag.length === 0 && <p className="empty dark">No pets yet!<br />Smash an egg and bring its pet home.</p>}
        </div>
      </div>
      <button type="button" className="equip-best" onClick={() => act('equipBest')}>Equip Best</button>
    </div>
  );
}
