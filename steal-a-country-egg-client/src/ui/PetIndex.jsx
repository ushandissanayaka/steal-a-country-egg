// The Pet Index, like the reference game's: a blue title bar, "Unlocked: n/N" and CLAIM ALL across the
// top, a scrolling list of zones (a picture of each zone, then its pets as cards coloured by rarity:
// pets you have brought back show their picture, the rest a dark silhouette and "???"; a red "!" on
// ones with a reward waiting; a bar of how many of the zone you have, with its reward) and on the right
// the chosen pet: its picture, rarity, biggest and smallest weight, how many, and its reward to claim.

import { useState } from 'react';
import { ZONES, formatMoney } from '../shared/gameData.js';
import { ZONE_PETS, PET_COUNT, RARITY_MULT } from '../game/entities/Pets.js';
import { petIcon } from './petIcons.js';
import { IndexBookIcon, CashIcon, FlexIcon } from './art.jsx';

const ZONE_ART = {
  1: ['#7cc8ff', '#5fd84a', '🌳'], 2: ['#ffd88a', '#e8a04a', '🏜️'], 3: ['#cfe8ff', '#ffffff', '🏔️'], 4: ['#5ac8ff', '#2a6ae8', '🌊'],
  5: ['#9ae86a', '#3a9a3a', '🦖'], 6: ['#8a5ae8', '#ff6a1a', '🌋'], 7: ['#3a1a4a', '#e8282e', '🏰'], 8: ['#ffd0e8', '#ff8ac8', '⛩️'],
  9: ['#e8f4ff', '#ffe680', '☁️'], 10: ['#ffb0dc', '#c87a3a', '🍭'], 11: ['#1a1060', '#c43ae8', '🪐'], 12: ['#e8e0ff', '#5ae8ff', '💎'],
};

function reward(name, zone, rarity) {
  const k = RARITY_MULT[rarity] * Math.pow(5, zone - 1);
  return { cash: Math.round(1200 * k), strength: Math.round(2 * k) };
}

export default function PetIndex({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const index = econ.index || {};
  const unlocked = Object.keys(index).length;
  const first = Object.keys(index)[0] || ZONE_PETS[1][0].name;
  const [sel, setSel] = useState(first);
  const selZone = Number(Object.entries(ZONE_PETS).find(([, l]) => l.some((p) => p.name === sel))?.[0] || 1);
  const selPet = ZONE_PETS[selZone].find((p) => p.name === sel);
  const rec = index[sel];
  const rw = reward(sel, selZone, selPet.rarity);

  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="popup index">
        <header className="blue"><h1>Pet Index</h1><button type="button" className="close" onClick={onClose}>✕</button></header>
        <div className="index-layout">
          <div className="index-main">
            <div className="unlocked"><IndexBookIcon /><b>Unlocked: {unlocked}/{PET_COUNT}</b></div>
            <div className="popup-body zones">
              {ZONES.map((z) => {
                const pets = ZONE_PETS[z.id] || [];
                const have = pets.filter((p) => index[p.name]).length;
                const [top, bottom, emoji] = ZONE_ART[z.id];
                const zoneDone = have === pets.length;
                return (
                  <div key={z.id} className="zone-row">
                    <div className="zone-pic" style={{ background: `linear-gradient(${top}, ${bottom})` }}>
                      <b>{z.name.replace(' Zone', '')}</b><span>{emoji}</span>
                    </div>
                    <div className="zone-pets">
                      {pets.map((p) => {
                        const r = index[p.name];
                        return (
                          <button type="button" key={p.name} className={`pet-card ${p.rarity.toLowerCase()} ${sel === p.name ? 'sel' : ''}`} onClick={() => setSel(p.name)}>
                            <b>{r ? p.name : '???'}</b>
                            <img src={petIcon(p.name)} alt="" className={r ? '' : 'shadow'} />
                            {r && !r.claimed && <em className="bang">!</em>}
                          </button>
                        );
                      })}
                      <div className="zone-bar">
                        <div className="fill" style={{ width: `${(have / pets.length) * 100}%` }} />
                        <span>{have}/{pets.length} Reward: ${formatMoney(25_000 * Math.pow(6, z.id - 1)).slice(1)}</span>
                      </div>
                      <button type="button" className={`zone-claim ${zoneDone && !econ.zoneClaimed?.[z.id] ? '' : 'locked'}`} disabled={!zoneDone || econ.zoneClaimed?.[z.id]}
                        onClick={() => act('claimZone', z.id)}>{econ.zoneClaimed?.[z.id] ? 'CLAIMED' : zoneDone ? 'CLAIM!' : 'LOCKED'}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <aside className="index-side">
            <button type="button" className="claim-all" onClick={() => act('claimAll')} disabled={!econ.unclaimed}>
              <IndexBookIcon /> CLAIM ALL ({econ.unclaimed || 0})!
            </button>
            <div className="pet-detail">
              <img src={petIcon(sel)} alt="" className={rec ? '' : 'shadow'} />
              <div className="shadow-disc" />
              <b>{rec ? sel : '???'}</b>
              <span className={`rarity ${selPet.rarity.toLowerCase()}`}>{selPet.rarity}</span>
              {rec ? (
                <>
                  <span className="big">Biggest {Math.round(rec.max)}KG</span>
                  <span className="small">Smallest {Math.round(rec.min)}KG (x{rec.count})</span>
                </>
              ) : <span className="small">Bring one back from the {ZONES[selZone - 1].name}!</span>}
            </div>
            <div className="reward-box">
              <b>Reward: {rec ? sel : '???'}</b>
              <div className="rewards">
                <div><CashIcon /><span>${formatMoney(rw.cash).slice(1)}</span></div>
                <div><FlexIcon /><span>+{formatMoney(rw.strength).slice(1)}</span></div>
              </div>
              <button type="button" className="claim" disabled={!rec || rec.claimed} onClick={() => act('claimIndex', sel)}>
                {rec?.claimed ? 'CLAIMED' : 'CLAIM!'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
