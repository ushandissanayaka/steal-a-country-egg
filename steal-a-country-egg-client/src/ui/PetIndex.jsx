// The Country Index, like the reference video's: a blue title bar; a scrolling list of the stages,
// each row a little picture of the stage, its country balls as cards coloured by rarity (the ones
// you have hatched show their picture, the rest a dark silhouette and "???", a red "!" where a reward
// waits), a bar of how many of the stage you have and the stage's bat (yours when you have them all).
// On the right the chosen country: its picture, rarity, $/s, its Rewards and its button. Along the
// bottom "n/N Collected" and Claim All.

import { useState } from 'react';
import { ZONES, formatMoney, RARITY_COLOR } from '../shared/gameData.js';
import { ZONE_PETS, PET_COUNT, RARITY_MULT } from '../game/entities/Pets.js';
import { BAT_FOR_ZONE, BAT_SKINS } from '../game/entities/Weapons.js';
import { petIcon } from './petIcons.js';
import { icon3d } from './icons3d.js';

const I3 = ({ name, className = '' }) => <img className={`i3d ${className}`} src={icon3d(name)} alt="" draggable="false" />;
const short = (n) => formatMoney(n).slice(1);
const rc = (r) => RARITY_COLOR[r] || '#f0f0ff';

// a little landscape of each stage: sky, ground and its landmark
const SCENES = {
  1: ['#8fd4ff', '#6ad84a', 'windmill'], 2: ['#9ad8ff', '#8acb4a', 'barn'], 3: ['#7ad0ff', '#2fa84a', 'palm'],
  4: ['#ffd0e0', '#6ac85a', 'pagoda'], 5: ['#9ae0ff', '#3ab85a', 'temple'], 6: ['#ffd890', '#e8b86a', 'pyramid'],
  7: ['#ffb86a', '#d8a04a', 'acacia'], 8: ['#7ad8ff', '#f0d88a', 'sail'], 9: ['#ffc890', '#5ab84a', 'dome'],
  10: ['#ffe0a0', '#e8c890', 'minaret'], 11: ['#cfe8ff', '#ffffff', 'igloo'], 12: ['#e0d0ff', '#b8a8f0', 'crystal'],
};
function Landmark({ kind }) {
  switch (kind) {
    case 'windmill': return <g><rect x="44" y="30" width="12" height="28" fill="#f4ead8" stroke="#16131f" strokeWidth="1.5" /><polygon points="42,30 50,20 58,30" fill="#c8282e" stroke="#16131f" strokeWidth="1.5" />{[0, 90, 180, 270].map((a) => <rect key={a} x="49" y="4" width="3" height="20" fill="#fff" stroke="#16131f" transform={`rotate(${a + 20} 50.5 26)`} />)}</g>;
    case 'barn': return <g><rect x="34" y="32" width="32" height="24" fill="#c8282e" stroke="#16131f" strokeWidth="1.5" /><polygon points="32,33 50,18 68,33" fill="#8a1a1a" stroke="#16131f" strokeWidth="1.5" /><rect x="45" y="42" width="10" height="14" fill="#fff" /></g>;
    case 'palm': return <g><path d="M50 58 Q48 40 52 24" stroke="#8a5a2e" strokeWidth="4" fill="none" />{[-60, -20, 20, 60, 100].map((a) => <ellipse key={a} cx="52" cy="24" rx="16" ry="4" fill="#2fb84a" stroke="#16131f" transform={`rotate(${a} 52 24) translate(10 0)`} />)}</g>;
    case 'pagoda': return <g>{[0, 1, 2].map((i) => <g key={i}><rect x={40 + i * 3} y={50 - i * 12} width={20 - i * 6} height="9" fill="#c8282e" stroke="#16131f" /><polygon points={`${34 + i * 3},${50 - i * 12} ${50},${42 - i * 12} ${66 - i * 3},${50 - i * 12}`} fill="#2a2a3a" /></g>)}</g>;
    case 'temple': return <g><rect x="36" y="40" width="28" height="18" fill="#ffd23a" stroke="#16131f" /><polygon points="40,40 50,10 60,40" fill="#e8a01a" stroke="#16131f" /></g>;
    case 'pyramid': return <g><polygon points="22,58 50,18 78,58" fill="#f0c870" stroke="#16131f" strokeWidth="1.5" /><polygon points="50,18 78,58 58,58" fill="#d8a850" /></g>;
    case 'acacia': return <g><path d="M50 58 L50 36 M50 40 L40 30 M50 40 L60 30" stroke="#5a3a1a" strokeWidth="3" /><ellipse cx="50" cy="26" rx="26" ry="7" fill="#5a9a2a" stroke="#16131f" /></g>;
    case 'sail': return <g>{[0, 1, 2].map((i) => <path key={i} d={`M${30 + i * 13} 56 Q${38 + i * 13} 26 ${48 + i * 13} 22 L${48 + i * 13} 56 Z`} fill="#ffffff" stroke="#16131f" />)}</g>;
    case 'dome': return <g><rect x="34" y="40" width="32" height="18" fill="#fff" stroke="#16131f" /><ellipse cx="50" cy="38" rx="12" ry="12" fill="#fff" stroke="#16131f" /><rect x="49" y="20" width="2" height="8" fill="#ffd23a" />{[28, 72].map((x) => <rect key={x} x={x - 2} y="26" width="4" height="32" fill="#fff" stroke="#16131f" />)}</g>;
    case 'minaret': return <g><rect x="34" y="42" width="24" height="16" fill="#f4e8c8" stroke="#16131f" /><ellipse cx="46" cy="40" rx="10" ry="9" fill="#2a8ae8" stroke="#16131f" /><rect x="64" y="14" width="6" height="44" fill="#f4e8c8" stroke="#16131f" /><polygon points="63,14 67,6 71,14" fill="#2a8ae8" /></g>;
    case 'igloo': return <g><path d="M28 58 A22 22 0 0 1 72 58 Z" fill="#f4f8ff" stroke="#16131f" strokeWidth="1.5" /><path d="M44 58 A6 6 0 0 1 56 58 Z" fill="#3a4a6a" /><path d="M34 46 H66 M30 52 H70 M40 40 H60" stroke="#a8c0e0" /></g>;
    case 'crystal': return <g>{[[40, 26], [52, 16], [62, 30]].map(([x, y], i) => <polygon key={i} points={`${x},${y} ${x + 6},${y + 8} ${x + 4},58 ${x - 4},58 ${x - 6},${y + 8}`} fill={['#c86aff', '#5ae8ff', '#ff6ad8'][i]} stroke="#16131f" />)}</g>;
    default: return null;
  }
}
function ZoneScene({ zone }) {
  const [sky, ground, kind] = SCENES[zone.id] || SCENES[1];
  return (
    <svg className="zone-scene" viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="70" fill={sky} />
      <circle cx="82" cy="14" r="7" fill="#fff6b0" />
      <ellipse cx="22" cy="16" rx="12" ry="4" fill="#fff" opacity="0.85" />
      <path d={`M0 52 Q25 44 50 52 T100 50 V70 H0 Z`} fill={ground} stroke="#16131f" strokeWidth="1" />
      <Landmark kind={kind} />
      <text x="50" y="11" textAnchor="middle" fontSize={zone.name.length > 12 ? 6 : 8} fontWeight="800" fill="#fff" stroke="#16131f" strokeWidth="1.6" paintOrder="stroke">{zone.name.replace(' Zone', '')}</text>
    </svg>
  );
}

function reward(zone, rarity) {
  const k = (RARITY_MULT[rarity] || 1) * Math.pow(5, zone - 1);
  return { cash: Math.round(1200 * k), strength: Math.round(2 * k) };
}

export default function PetIndex({ ui, act, onClose }) {
  const econ = ui.econ || {};
  const index = econ.index || {};
  const all = Object.values(ZONE_PETS).flat();
  const collected = all.filter((p) => index[p.name]).length;
  const unclaimed = all.filter((p) => index[p.name] && !index[p.name].claimed).length;
  const [sel, setSel] = useState(() => all.find((p) => index[p.name])?.name || all[0].name);
  const selZone = Number(Object.entries(ZONE_PETS).find(([, l]) => l.some((p) => p.name === sel))?.[0] || 1);
  const selPet = ZONE_PETS[selZone].find((p) => p.name === sel) || all[0];
  const rec = index[sel];
  const rw = reward(selZone, selPet.rarity);

  return (
    <div className="popup-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <div className="index2-wrap">
      <div className="v2-pop index2">
        <header className="v2-head sky"><h1>COUNTRY INDEX</h1><button type="button" className="v2-x" onClick={onClose}>✕</button></header>
        <div className="index2-layout">
          <div className="index2-list">
            {ZONES.map((z) => {
              const balls = ZONE_PETS[z.id] || [];
              const have = balls.filter((p) => index[p.name]).length;
              const done = balls.length > 0 && have === balls.length;
              const bat = BAT_FOR_ZONE[z.id];
              return (
                <div key={z.id} className="zrow">
                  <ZoneScene zone={z} />
                  <div className="zright">
                    <div className="zcards">
                      {balls.map((p) => {
                        const r = index[p.name];
                        return (
                          <button type="button" key={p.name} className={`zcard ${sel === p.name ? 'sel' : ''} ${r ? 'got' : ''}`} style={{ '--rc': rc(p.rarity) }} onClick={() => setSel(p.name)}>
                            <small>{r ? p.name : '???'}</small>
                            <img src={petIcon(p.name)} alt="" className={r ? '' : 'shadow'} />
                            {r && !r.claimed && <em className="bang">!</em>}
                          </button>
                        );
                      })}
                    </div>
                    <div className="zbar">
                      <span className="bar"><i style={{ width: `${balls.length ? (have / balls.length) * 100 : 0}%` }} /><b>{have}/{balls.length}</b></span>
                      {bat && (
                        <button type="button" className={`zbat ${done ? 'ready' : ''} ${econ.zoneClaimed?.[z.id] ? 'got' : ''}`} title={`${BAT_SKINS[bat].name}: collect every country of this stage`}
                          onClick={() => act('claimZone', z.id)}>
                          <I3 name={`bat:${bat}`} />{econ.zoneClaimed?.[z.id] ? '✓' : done ? 'CLAIM' : ''}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <aside className="index2-side">
            <div className="sel-box">
            <div className="sel-pic" style={{ '--rc': rc(selPet.rarity) }}><img src={petIcon(selPet.name)} alt="" className={rec ? '' : 'shadow'} /></div>
            <b className="sel-name">{rec ? selPet.name : '???'}</b>
            <small className="sel-rar" style={{ color: rc(selPet.rarity) }}>{selPet.rarity}</small>
            <small className="sel-money">${short(selPet.kind?.money || 0)}/s</small>
            {rec && <small className="sel-kg">Max {rec.max.toFixed(1)} KG · x{rec.count}</small>}
            </div>
            <div className="rewards">
              <b>Rewards:</b>
              <div className="rw"><span><I3 name="cash" />${short(rw.cash)}</span><span><I3 name="dumbbell" />+{short(rw.strength)}</span></div>
              {!rec ? <button type="button" className="v2-buy grey" disabled>LOCKED</button>
                : rec.claimed ? <button type="button" className="v2-buy grey" disabled>CLAIMED</button>
                  : <button type="button" className="v2-buy green" onClick={() => act('claimIndex', sel)}>CLAIM</button>}
            </div>
          </aside>
        </div>
      </div>
        <footer className="index2-foot">
          <span className="collected"><I3 name="book" />{collected}/{PET_COUNT} Collected</span>
          <button type="button" className={`v2-buy claim-all2 ${unclaimed ? 'green' : 'grey'}`} disabled={!unclaimed} onClick={() => act('claimAll')}>Claim All ({unclaimed})</button>
        </footer>
      </div>
    </div>
  );
}
