// Ember Banner Tactics — deterministic mid-battle staging for screenshots
// (?shot=cover / volley / shrine / victory). Each scene is a real battle
// state reached through the engine's own fields: real units, real forecast,
// real overlays — arranged so the game's systems read at a glance.

import { createBattle, pushLog } from './battle-engine.js';

function place(state, name, x, y, hp) {
  const unit = state.units.find((u) => u.name === name && u.alive);
  if (!unit) return null;
  unit.x = x; unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function placeFoe(state, cls, occurrence, x, y, hp) {
  const foes = state.units.filter((u) => u.side === 'foe' && u.cls === cls);
  const unit = foes[occurrence];
  if (!unit) return null;
  unit.x = x; unit.y = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setActive(state, unit, phase) {
  state.activeId = unit.id;
  state.phase = phase;
  state.cursor = { x: unit.x, y: unit.y };
  state.queue = state.units
    .filter((u) => u.alive && u !== unit && !u.acted)
    .sort((a, b) => b.spd - a.spd)
    .map((u) => u.id);
}

// Cover: Ser Brann on the bridge, mid-preview against a flanked raider —
// blue move tiles, red attack tiles, exact numbers and the counter warning.
function stageCover() {
  const state = createBattle(0, 11);
  state.round = 3;
  state.log = [];
  const knight = place(state, 'Ser Brann', 8, 4, 26);
  place(state, 'Wren', 9, 3, 21);
  place(state, 'Sella', 6, 3, 23);
  place(state, 'Odile', 6, 5, 17);
  place(state, 'Pell', 7, 4, 24);
  const raider = placeFoe(state, 'raider', 0, 9, 4, 12);
  placeFoe(state, 'raider', 1, 10, 2, 18);
  placeFoe(state, 'raider', 2, 10, 6, 26);
  placeFoe(state, 'hollow', 0, 11, 2, 21);
  placeFoe(state, 'hexer', 0, 11, 5, 15);
  placeFoe(state, 'brute', 0, 11, 4, 34);
  for (const name of ['Wren', 'Sella']) {
    const u = state.units.find((x) => x.name === name);
    if (u) u.acted = true;
  }
  setActive(state, knight, 'preview');
  state.undoSnapshot = { x: 6, y: 4 };
  state.selectedDest = { x: 8, y: 4 };
  state.previewTargetId = raider.id;
  pushLog(state, 'Sella strikes Hollow Archer for 7 (21 → 14 HP)', 'good');
  pushLog(state, 'Pale Hexer catches Odile — MISS. Needed 61, rolled 78. (Emberwood cover −20 Hit; Emberwood −15 Evade)', 'miss');
  pushLog(state, 'Wren circles behind the raider — flanking set up for Ser Brann.', 'info');
  return { state, overlay: null, hover: { x: 9, y: 4 }, floats: [] };
}

// Ability moment: Sella aims an Ember Volley at a clustered raider pack.
function stageVolley() {
  const state = createBattle(0, 12);
  state.round = 4;
  state.log = [];
  const archer = place(state, 'Sella', 7, 4, 19);
  place(state, 'Ser Brann', 8, 5, 24);
  place(state, 'Wren', 8, 3, 16);
  place(state, 'Odile', 6, 6, 22);
  place(state, 'Pell', 6, 4, 20);
  placeFoe(state, 'raider', 0, 10, 4, 14);
  placeFoe(state, 'raider', 1, 10, 3, 20);
  placeFoe(state, 'raider', 2, 10, 5, 9);
  placeFoe(state, 'hollow', 0, 12, 3, 13);
  placeFoe(state, 'hexer', 0, 11, 6, 21);
  placeFoe(state, 'brute', 0, 11, 4, 31);
  setActive(state, archer, 'ability');
  state.undoSnapshot = { x: 5, y: 5 };
  state.selectedDest = { x: 7, y: 4 };
  pushLog(state, 'Cinder Brute slams Ser Brann for 8 (32 → 24 HP)', 'bad');
  pushLog(state, 'Pell mends Wren for 12 HP and washes away the burning.', 'heal');
  pushLog(state, 'The raiders bunch up on the far bank — a volley would catch three.', 'info');
  return {
    state, overlay: null, hover: { x: 10, y: 4 },
    floats: [{ x: 8, y: 5, text: '-8', color: '#ff8a7a', born: performance.now() - 250 }],
  };
}

// Later objective: the shrine chapter, knight standing on the ember stones
// with the Channel action ready while foes close in.
function stageShrine() {
  const state = createBattle(1, 13);
  state.round = 5;
  state.log = [];
  const knight = place(state, 'Ser Brann', 8, 4, 19);
  place(state, 'Wren', 7, 3, 22);
  place(state, 'Sella', 6, 5, 15);
  place(state, 'Odile', 7, 6, 18);
  place(state, 'Pell', 6, 4, 24);
  const raider = placeFoe(state, 'raider', 0, 9, 4, 11);
  placeFoe(state, 'raider', 1, 8, 2, 26);
  placeFoe(state, 'raider', 2, 8, 7, 17);
  placeFoe(state, 'hollow', 0, 11, 2, 21);
  placeFoe(state, 'hollow', 1, 12, 7, 14);
  placeFoe(state, 'hexer', 0, 10, 6, 21);
  placeFoe(state, 'brute', 0, 10, 5, 29);
  knight.status.rallied = true;
  setActive(state, knight, 'action');
  state.undoSnapshot = { x: 5, y: 3 };
  state.selectedDest = { x: 8, y: 4 };
  pushLog(state, 'Ser Brann raises the banner — Ser Brann, Wren, Pell Rallied (+15 Hit, +2 Def).', 'good');
  pushLog(state, 'Hollow Archer catches Sella — MISS. Needed 54, rolled 71. (Broken Ruin cover −25 Hit)', 'miss');
  pushLog(state, 'Ser Brann reaches the shrine. Channel the ember to win!', 'chapter');
  return { state, overlay: null, hover: { x: 8, y: 4 }, floats: [], inspectId: raider.id };
}

// Ending: the Warden has fallen in chapter 3 and the victory panel is up,
// with the surviving heroes standing over the battlefield.
function stageVictory() {
  const state = createBattle(2, 14);
  state.round = 7;
  state.log = [];
  place(state, 'Ser Brann', 9, 4, 14);
  place(state, 'Wren', 10, 3, 9);
  place(state, 'Sella', 8, 5, 17);
  place(state, 'Odile', 9, 6, 11);
  place(state, 'Pell', 8, 4, 20);
  const warden = placeFoe(state, 'warden', 0, 11, 4, 0);
  warden.alive = false;
  placeFoe(state, 'brute', 0, 10, 5, 18);
  placeFoe(state, 'hexer', 0, 11, 6, 8);
  placeFoe(state, 'hollow', 0, 12, 2, 21);
  placeFoe(state, 'raider', 0, 8, 6, 0).alive = false;
  placeFoe(state, 'raider', 1, 8, 2, 13);
  placeFoe(state, 'hexer', 1, 10, 7, 21);
  state.stats = { dealt: 148, taken: 71, kills: 3, misses: 4, heals: 24 };
  state.result = 'victory';
  state.phase = 'over';
  state.activeId = null;
  pushLog(state, 'Odile catches Ashen Warden for 9 — CRITICAL! (9 → 0 HP)', 'crit');
  pushLog(state, 'Ashen Warden is defeated.', 'good');
  pushLog(state, 'The Ashen Warden falls. The ember is free.', 'chapter');
  return {
    state, overlay: 'victory', hover: null,
    floats: [{ x: 11, y: 4, text: '-9 CRIT', color: '#ffd166', big: true, born: performance.now() - 200 }],
  };
}

export function stageScreenshot(name) {
  if (name === 'cover') return stageCover();
  if (name === 'volley') return stageVolley();
  if (name === 'shrine') return stageShrine();
  if (name === 'victory') return stageVictory();
  return null;
}
