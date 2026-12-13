// Ember Banner Tactics — headless playtest: simulates whole battles in Node
// with a greedy hero policy against the real enemy AI, across seeds and all
// three chapters. Run: node playtest.mjs
import {
  createBattle, activeUnit, moveActiveUnit, commitAttack, waitAction,
  useAreaAbility, useTargetAbility, useInstantAbility, channelShrine,
  livingUnits, aoeTiles,
} from './game/src/battle-engine.js';
import { reachableTiles, inRange, manhattan, terrainAt, unitAt } from './game/src/pathfinding-and-ranges.js';
import { forecastCombat, expectedDamage } from './game/src/combat-forecast.js';
import { runEnemyActivation } from './game/src/enemy-ai.js';

function heroActivation(state, unit) {
  // Channel only when healthy enough to hold the stones for a full round.
  if (terrainAt(state, unit.x, unit.y)?.shrine && unit.hp > unit.maxHp * 0.55
    && channelShrine(state, unit)) return;
  const reach = reachableTiles(state, unit);
  const foes = livingUnits(state, 'foe');
  let best = null;
  for (const tile of reach.tiles.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    const t = terrainAt(state, tile.x, tile.y);
    let base = t.def * 1.5 + t.evade * 0.1 - Math.min(...foes.map((f) => manhattan(tile, f))) * 1.7;
    // Do not end a turn where half the enemy army can reach you.
    const danger = foes.filter((f) => manhattan(tile, f) <= f.move + f.range[1]).length;
    base -= Math.max(0, danger - 1) * 4.5;
    if (t.shrine && state.chapter.objectiveKind === 'seize') base += 14;
    const consider = (plan) => { if (!best || plan.score > best.score) best = plan; };
    if (unit.ability.kind === 'mend' && unit.cooldown === 0) {
      for (const ally of livingUnits(state, 'hero')) {
        if (ally.hp <= ally.maxHp - 7 && Math.abs(ally.x - tile.x) + Math.abs(ally.y - tile.y) <= 2) {
          consider({ score: base + 22, x: tile.x, y: tile.y, action: 'mend', targetId: ally.id });
        }
      }
    }
    if ((unit.ability.kind === 'volley' || unit.ability.kind === 'nova') && unit.cooldown === 0) {
      const r = unit.ability.kind === 'volley' ? 3 : 2;
      for (let cy = 0; cy < state.rows.length; cy++) for (let cx = 0; cx < state.rows[0].length; cx++) {
        if (Math.abs(cx - tile.x) + Math.abs(cy - tile.y) > r) continue;
        let score = 0, victims = 0;
        for (const at of aoeTiles(unit.ability.kind, cx, cy)) {
          const v = unitAt(state, at.x, at.y);
          if (!v || v.side !== 'foe') continue;
          const fc = forecastCombat(state, ghost, v, tile.x, tile.y, { noCounter: true, damageScale: at.scale });
          score += expectedDamage(fc) * 2.2 + (fc.dmg >= v.hp ? 22 : 0);
          victims++;
        }
        if (victims >= 2) consider({ score: base + score, x: tile.x, y: tile.y, action: 'area', cx, cy });
      }
    }
    for (const foe of foes) {
      if (!inRange(state, unit, tile.x, tile.y, foe)) continue;
      const fc = forecastCombat(state, ghost, foe, tile.x, tile.y);
      let score = base + expectedDamage(fc) * 2.2 + (fc.dmg >= foe.hp ? 28 : 0);
      if (fc.counter) score -= expectedDamage(fc.counter) * 1.4 + (fc.counter.dmg >= unit.hp ? 30 : 0);
      consider({ score, x: tile.x, y: tile.y, action: 'attack', targetId: foe.id });
      if (unit.ability.kind === 'pierce' && unit.cooldown === 0) {
        const pf = forecastCombat(state, ghost, foe, tile.x, tile.y, { ignoreCover: true, doubleFlank: true });
        consider({ score: base + expectedDamage(pf) * 2.3 + (pf.dmg >= foe.hp ? 28 : 0), x: tile.x, y: tile.y, action: 'pierce', targetId: foe.id });
      }
    }
    consider({ score: base - 5, x: tile.x, y: tile.y, action: 'wait' });
  }
  if (unit.ability.kind === 'rally' && unit.cooldown === 0 && state.round >= 2
    && livingUnits(state, 'hero').filter((a) => manhattan(unit, a) <= 2).length >= 3
    && best.action === 'wait') {
    moveActiveUnit(state, best.x, best.y);
    if (useInstantAbility(state, unit)) return;
  }
  moveActiveUnit(state, best.x, best.y);
  if (terrainAt(state, unit.x, unit.y)?.shrine && unit.hp > unit.maxHp * 0.55
    && best.action === 'wait' && channelShrine(state, unit)) return;
  if (best.action === 'attack') commitAttack(state, best.targetId);
  else if (best.action === 'area') useAreaAbility(state, unit, best.cx, best.cy);
  else if (best.action === 'mend' || best.action === 'pierce') useTargetAbility(state, unit, best.targetId);
  else waitAction(state);
}

let failures = 0;
for (let chapter = 0; chapter < 3; chapter++) {
  let wins = 0, roundsTotal = 0;
  const seeds = 24;
  for (let seed = 1; seed <= seeds; seed++) {
    const state = createBattle(chapter, seed * 31 + chapter);
    let steps = 0;
    while (!state.result && steps < 600) {
      const unit = activeUnit(state);
      if (!unit) break;
      if (unit.side === 'hero') heroActivation(state, unit);
      else runEnemyActivation(state, unit);
      steps++;
    }
    if (!state.result) { failures++; console.log(`chapter ${chapter + 1} seed ${seed}: NO RESULT after ${steps} activations`); }
    if (state.result === 'victory') wins++;
    roundsTotal += state.round;
  }
  console.log(`chapter ${chapter + 1}: hero policy won ${wins}/${seeds}, avg rounds ${(roundsTotal / seeds).toFixed(1)}`);
}
console.log(failures ? `FAILURES: ${failures}` : 'all simulated battles reached victory or defeat');
process.exit(failures ? 1 : 0);
