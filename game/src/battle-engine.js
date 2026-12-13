// Ember Banner Tactics — battle state and rules: initiative order, moving,
// attacking, abilities, statuses, objectives, victory and defeat.
// No DOM here: the browser drives it, and Node playtests it headlessly.

import { CLASSES } from './classes-and-terrain.js';
import { CHAPTERS } from './maps-and-chapters.js';
import { terrainAt, unitAt, reachableTiles, inRange, manhattan } from './pathfinding-and-ranges.js';
import { forecastCombat } from './combat-forecast.js';

// Small seeded RNG so a battle is reproducible and the playtest is stable.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextUnitId = 1;
function spawnUnit(spec, side) {
  const cls = CLASSES[spec.cls];
  return {
    id: nextUnitId++, cls: spec.cls, className: cls.name, short: cls.short,
    glyph: cls.glyph, name: spec.name, side, boss: !!spec.boss,
    x: spec.x, y: spec.y, hp: spec.hp ?? cls.hp, maxHp: spec.hp ?? cls.hp,
    atk: cls.atk, def: cls.def, spd: cls.spd, move: cls.move,
    range: cls.range, hit: cls.hit, crit: cls.crit,
    weapon: cls.weapon, magic: cls.magic, ability: cls.ability,
    cooldown: 0, alive: true, acted: false, status: {},
  };
}

export function createBattle(chapterIndex, seed = 7) {
  const chapter = CHAPTERS[chapterIndex];
  const state = {
    chapterIndex, chapter, rows: chapter.map,
    units: [
      ...chapter.heroes.map((h) => spawnUnit(h, 'hero')),
      ...chapter.foes.map((f) => spawnUnit(f, 'foe')),
    ],
    round: 1, queue: [], activeId: null,
    phase: 'intro', // intro | move | action | preview | ability | enemy | over
    selectedDest: null, previewTargetId: null, abilityAim: null,
    log: [], events: [], rng: makeRng(seed), seed,
    result: null, channelingId: null,
    stats: { dealt: 0, taken: 0, kills: 0, misses: 0, heals: 0 },
    undoSnapshot: null, cursor: { x: 2, y: 4 },
  };
  pushLog(state, `${chapter.title}. ${chapter.objective}.`, 'chapter');
  startRound(state);
  return state;
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ text, kind, round: state.round });
  if (state.log.length > 60) state.log.shift();
}

export function activeUnit(state) {
  return state.units.find((u) => u.id === state.activeId) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (!side || u.side === side));
}

// Initiative: fastest first, heroes win ties. The queue is the visible turn
// order bar — what you see is exactly who acts next.
export function initiativeOrder(state) {
  return livingUnits(state)
    .slice()
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
}

function startRound(state) {
  // The ash storm: from round 10 the valley itself turns hostile, so no
  // battle can stall forever — finish it, or the ash finishes everyone.
  if (state.round >= 10 && !state.result) {
    const storm = state.round - 9;
    pushLog(state, `◆ The ash storm bites: every unit loses ${storm} HP. End this soon!`, 'burn');
    for (const u of livingUnits(state)) hurtUnit(state, u, storm, 'storm');
    if (checkBattleEnd(state)) return;
  }
  for (const u of state.units) {
    u.acted = false;
    if (u.cooldown > 0) u.cooldown--;
    delete u.status.rallied;
    delete u.status.frenzied;
  }
  state.queue = initiativeOrder(state).map((u) => u.id);
  advanceToNextUnit(state);
}

function advanceToNextUnit(state) {
  state.selectedDest = null;
  state.previewTargetId = null;
  state.abilityAim = null;
  state.undoSnapshot = null;
  while (state.queue.length) {
    const id = state.queue.shift();
    const unit = state.units.find((u) => u.id === id);
    if (!unit || !unit.alive || unit.acted) continue;
    state.activeId = id;
    state.cursor = { x: unit.x, y: unit.y };
    // A channelled ember flares at the start of the channeler's next turn,
    // if they are still standing on the shrine — hold the stones!
    if (state.channelingId === id && unit.alive && terrainAt(state, unit.x, unit.y)?.shrine) {
      pushLog(state, `${unit.name} holds the shrine — the ember flares back to life!`, 'chapter');
      state.events.push({ type: 'channel', unitId: unit.id, x: unit.x, y: unit.y });
      state.result = 'victory';
      state.phase = 'over';
      return;
    }
    // Burning bites at the start of the victim's own activation.
    if (unit.status.burn > 0) {
      unit.status.burn--;
      hurtUnit(state, unit, 3, 'burn');
      pushLog(state, `${unit.name} burns for 3 HP${unit.alive ? '' : ' and falls'}.`, 'burn');
      if (checkBattleEnd(state)) return;
      if (!unit.alive) { unit.acted = true; continue; }
    }
    state.phase = unit.side === 'hero' ? 'move' : 'enemy';
    return;
  }
  state.round++;
  pushLog(state, `— Round ${state.round} —`, 'round');
  startRound(state);
}

export function endActivation(state) {
  const unit = activeUnit(state);
  if (unit) unit.acted = true;
  state.events.push({ type: 'activationEnd', unitId: unit?.id });
  if (checkBattleEnd(state)) return;
  advanceToNextUnit(state);
}

// Moving is free to take back until an action is committed: the snapshot
// powers the Undo Move button.
export function moveActiveUnit(state, x, y) {
  const unit = activeUnit(state);
  if (!unit) return false;
  const reach = reachableTiles(state, unit);
  if (!reach.tiles.has(x + ',' + y)) return false;
  state.undoSnapshot = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y;
  state.selectedDest = { x, y };
  state.phase = 'action';
  state.events.push({ type: 'move', unitId: unit.id, x, y });
  return true;
}

export function undoMove(state) {
  const unit = activeUnit(state);
  if (!unit || !state.undoSnapshot || state.phase !== 'action') return false;
  unit.x = state.undoSnapshot.x;
  unit.y = state.undoSnapshot.y;
  state.undoSnapshot = null;
  state.selectedDest = null;
  state.previewTargetId = null;
  state.phase = 'move';
  pushLog(state, `${unit.name} steps back. Move undone.`, 'info');
  return true;
}

export function targetsInRange(state, unit) {
  return livingUnits(state, unit.side === 'hero' ? 'foe' : 'hero')
    .filter((t) => inRange(state, unit, unit.x, unit.y, t));
}

function hurtUnit(state, unit, dmg, source) {
  unit.hp = Math.max(0, unit.hp - dmg);
  if (unit.side === 'hero') state.stats.taken += dmg; else state.stats.dealt += dmg;
  state.events.push({ type: 'damage', unitId: unit.id, amount: dmg, source, x: unit.x, y: unit.y });
  if (unit.hp <= 0 && unit.alive) {
    unit.alive = false;
    if (unit.side === 'foe') state.stats.kills++;
    state.events.push({ type: 'death', unitId: unit.id, x: unit.x, y: unit.y });
    pushLog(state, `${unit.name} is defeated.`, unit.side === 'foe' ? 'good' : 'bad');
  }
}

function rollStrike(state, attacker, defender, stats, label) {
  const roll = Math.floor(state.rng() * 100);
  if (roll >= stats.hit) {
    if (attacker.side === 'hero') state.stats.misses++;
    const why = stats.notes.length ? ` (${stats.notes.join('; ')})` : '';
    pushLog(state, `${attacker.name} ${label} ${defender.name} — MISS. Needed ${stats.hit}, rolled ${roll + 1}.${why}`, 'miss');
    state.events.push({ type: 'miss', unitId: defender.id, x: defender.x, y: defender.y });
    return { hit: false, dmg: 0 };
  }
  const crit = Math.floor(state.rng() * 100) < stats.crit;
  const dmg = crit ? stats.critDmg : stats.dmg;
  pushLog(state,
    `${attacker.name} ${label} ${defender.name} for ${dmg}${crit ? ' — CRITICAL!' : ''} `
    + `(${defender.hp} → ${Math.max(0, defender.hp - dmg)} HP)`,
    crit ? 'crit' : attacker.side === 'hero' ? 'good' : 'bad');
  hurtUnit(state, defender, dmg, 'strike');
  return { hit: true, dmg, crit };
}

// One committed attack plus the counter-attack the forecast promised.
export function resolveAttack(state, attacker, defender, opts = {}) {
  const fc = forecastCombat(state, attacker, defender, attacker.x, attacker.y, opts);
  state.events.push({ type: 'attack', unitId: attacker.id, targetId: defender.id });
  rollStrike(state, attacker, defender, fc, opts.label || 'strikes');
  if (defender.alive && fc.counter && !checkBattleEnd(state)) {
    rollStrike(state, defender, attacker, fc.counter, 'counters');
  }
  return fc;
}

export function commitAttack(state, targetId) {
  const unit = activeUnit(state);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!unit || !target || !inRange(state, unit, unit.x, unit.y, target)) return false;
  state.undoSnapshot = null;
  resolveAttack(state, unit, target);
  endActivation(state);
  return true;
}

// --- Abilities -------------------------------------------------------------
// Each class ability is a different shape of decision: an aura, a 3×3 rain,
// a burning cross, a heal, a cover-ignoring pierce, a frenzy, a splash slam.

export function abilityTargets(state, unit) {
  const kind = unit.ability.kind;
  if (kind === 'mend') {
    return livingUnits(state, unit.side).filter((a) => manhattan(unit, a) <= 2 && (a.hp < a.maxHp || a.status.burn));
  }
  if (kind === 'pierce') return targetsInRange(state, unit);
  return []; // rally / frenzy are instant; volley / nova / slam aim at tiles or foes
}

export function useInstantAbility(state, unit) {
  const kind = unit.ability.kind;
  if (unit.cooldown > 0) return false;
  if (kind === 'rally') {
    const allies = livingUnits(state, unit.side).filter((a) => manhattan(unit, a) <= 2);
    for (const a of allies) a.status.rallied = true;
    pushLog(state, `${unit.name} raises the banner — ${allies.map((a) => a.name).join(', ')} Rallied (+15 Hit, +2 Def).`, 'good');
    state.events.push({ type: 'rally', unitId: unit.id, x: unit.x, y: unit.y });
  } else if (kind === 'frenzy') {
    unit.status.frenzied = true;
    pushLog(state, `${unit.name} flies into an Ash Frenzy (+4 Atk, −2 Def).`, 'bad');
    state.events.push({ type: 'frenzy', unitId: unit.id, x: unit.x, y: unit.y });
  } else return false;
  unit.cooldown = unit.ability.cooldown;
  endActivation(state);
  return true;
}

export function aoeTiles(kind, cx, cy) {
  const tiles = [];
  if (kind === 'volley') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push({ x: cx + dx, y: cy + dy, scale: 0.65 });
  } else if (kind === 'nova') {
    tiles.push({ x: cx, y: cy, scale: 1 });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tiles.push({ x: cx + dx, y: cy + dy, scale: 0.5 });
  }
  return tiles;
}

export function useAreaAbility(state, unit, cx, cy) {
  const kind = unit.ability.kind;
  if (unit.cooldown > 0 || (kind !== 'volley' && kind !== 'nova')) return false;
  const reach = kind === 'volley' ? 3 : 2;
  if (manhattan(unit, { x: cx, y: cy }) > reach) return false;
  unit.cooldown = unit.ability.cooldown;
  state.events.push({ type: kind, unitId: unit.id, x: cx, y: cy });
  pushLog(state, `${unit.name} unleashes ${unit.ability.name}!`, unit.side === 'hero' ? 'good' : 'bad');
  for (const tile of aoeTiles(kind, cx, cy)) {
    const victim = unitAt(state, tile.x, tile.y);
    if (!victim || victim.side === unit.side) continue;
    const fc = forecastCombat(state, unit, victim, unit.x, unit.y,
      { noCounter: true, damageScale: tile.scale });
    const result = rollStrike(state, unit, victim, fc, 'catches');
    if (result.hit && kind === 'nova' && victim.alive) {
      victim.status.burn = 2;
      pushLog(state, `${victim.name} is Burning.`, 'burn');
    }
  }
  endActivation(state);
  return true;
}

export function useTargetAbility(state, unit, targetId) {
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!target || unit.cooldown > 0) return false;
  const kind = unit.ability.kind;
  if (kind === 'mend') {
    if (target.side !== unit.side || manhattan(unit, target) > 2) return false;
    const healed = Math.min(12, target.maxHp - target.hp);
    target.hp += healed;
    delete target.status.burn;
    state.stats.heals += healed;
    pushLog(state, `${unit.name} mends ${target.name} for ${healed} HP and washes away the burning.`, 'heal');
    state.events.push({ type: 'heal', unitId: target.id, amount: healed, x: target.x, y: target.y });
  } else if (kind === 'pierce') {
    if (!inRange(state, unit, unit.x, unit.y, target)) return false;
    resolveAttack(state, unit, target,
      { ignoreCover: true, doubleFlank: true, label: 'pierces through the cover of' });
  } else if (kind === 'slam') {
    if (!inRange(state, unit, unit.x, unit.y, target)) return false;
    state.events.push({ type: 'slam', unitId: unit.id, x: target.x, y: target.y });
    resolveAttack(state, unit, target, { label: 'slams' });
    for (const other of livingUnits(state, target.side)) {
      if (other === target || manhattan(other, target) !== 1) continue;
      const splash = Math.max(1, Math.round(unit.atk / 2) - other.def);
      pushLog(state, `The slam splashes ${other.name} for ${splash} and sets them Burning.`, 'burn');
      hurtUnit(state, other, splash, 'slam');
      if (other.alive) other.status.burn = 2;
    }
  } else return false;
  unit.cooldown = unit.ability.cooldown;
  endActivation(state);
  return true;
}

export function channelShrine(state, unit) {
  const tile = terrainAt(state, unit.x, unit.y);
  if (!tile?.shrine || state.chapter.objectiveKind !== 'seize') return false;
  state.channelingId = unit.id;
  pushLog(state, `${unit.name} begins channelling the ember — hold the shrine until ${unit.name}'s next turn!`, 'chapter');
  state.events.push({ type: 'channel', unitId: unit.id, x: unit.x, y: unit.y });
  endActivation(state);
  return true;
}

export function waitAction(state) {
  const unit = activeUnit(state);
  if (!unit) return;
  const tile = terrainAt(state, unit.x, unit.y);
  pushLog(state, `${unit.name} holds position${tile && tile.id !== 'plain' ? ' in the ' + tile.name : ''}.`, 'info');
  endActivation(state);
}

export function checkBattleEnd(state) {
  if (state.result) return true;
  const heroes = livingUnits(state, 'hero');
  const foes = livingUnits(state, 'foe');
  const kind = state.chapter.objectiveKind;
  if (!heroes.length) {
    state.result = 'defeat';
    pushLog(state, 'The banner falls. The valley goes dark.', 'bad');
  } else if (kind === 'rout' && !foes.length) {
    state.result = 'victory';
    pushLog(state, 'The raiders are routed — the ford is yours.', 'chapter');
  } else if (kind === 'boss' && !foes.some((f) => f.boss)) {
    state.result = 'victory';
    pushLog(state, 'The Ashen Warden falls. The ember is free.', 'chapter');
  }
  if (state.result) state.phase = 'over';
  return !!state.result;
}
