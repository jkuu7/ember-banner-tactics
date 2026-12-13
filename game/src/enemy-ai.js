// Ember Banner Tactics — the enemy AI. It plans with the very same forecast
// the player reads: every reachable square × every target is scored by
// expected damage dealt, minus the counter it would eat, plus terrain and
// objective pressure. No hidden bonuses, no cheating dice.

import { reachableTiles, terrainAt, manhattan, inRange, unitAt } from './pathfinding-and-ranges.js';
import { forecastCombat, expectedDamage } from './combat-forecast.js';
import {
  livingUnits, moveActiveUnit, commitAttack, useInstantAbility,
  useAreaAbility, useTargetAbility, waitAction, aoeTiles,
} from './battle-engine.js';

function terrainScore(state, unit, x, y) {
  const t = terrainAt(state, x, y);
  if (!t) return -99;
  let score = t.def * 1.6 + t.evade * 0.12 + (t.cover || 0) * 0.08;
  if (t.vent) score += 2;
  if (t.shrine) score += 3;
  // Standing beside friends sets up flanks; standing alone invites them.
  for (const ally of livingUnits(state, unit.side)) {
    if (ally !== unit && Math.abs(ally.x - x) + Math.abs(ally.y - y) === 1) score += 0.55;
  }
  return score;
}

function scoreAttackFrom(state, unit, x, y, target) {
  const ghost = { ...unit, x, y };
  const fc = forecastCombat(state, ghost, target, x, y);
  let score = expectedDamage(fc) * 2.2;
  if (fc.dmg >= target.hp) score += 26 + fc.hit * 0.25; // a kill is worth chasing
  if (target.cls === 'mender' || target.cls === 'mage') score += 4; // hunt the fragile
  if (state.channelingId === target.id) score += 30; // stop the channel at all costs
  if (fc.counter) {
    score -= expectedDamage(fc.counter) * 1.5;
    if (fc.counter.dmg >= unit.hp) score -= 30; // do not trade your life away
  }
  return score;
}

function scoreAreaAbility(state, unit, x, y) {
  const kind = unit.ability.kind;
  const reach = kind === 'volley' ? 3 : 2;
  let best = null;
  for (let cy = 0; cy < state.rows.length; cy++) {
    for (let cx = 0; cx < state.rows[0].length; cx++) {
      if (Math.abs(cx - x) + Math.abs(cy - y) > reach) continue;
      let score = 0, victims = 0;
      for (const tile of aoeTiles(kind, cx, cy)) {
        const victim = unitAt(state, tile.x, tile.y);
        if (!victim || victim.side === unit.side) continue;
        const ghost = { ...unit, x, y };
        const fc = forecastCombat(state, ghost, victim, x, y, { noCounter: true, damageScale: tile.scale });
        score += expectedDamage(fc) * 2.2 + (fc.dmg >= victim.hp ? 20 : 0);
        victims++;
      }
      if (victims >= 2 && (!best || score > best.score)) best = { score, cx, cy, victims };
    }
  }
  return best;
}

// Decide one enemy activation, then perform it through the same engine calls
// the player's clicks use. Returns a short plan summary for the battle log.
export function planEnemyActivation(state, unit) {
  const heroes = livingUnits(state, 'hero');
  const reach = reachableTiles(state, unit);
  let best = null;

  for (const tile of reach.tiles.values()) {
    const base = terrainScore(state, unit, tile.x, tile.y)
      - Math.min(...heroes.map((h) => manhattan(tile, h))) * 1.9; // close the distance, always
    const consider = (plan) => { if (!best || plan.score > best.score) best = plan; };

    // A healer enemy would mend; ours mostly hurt people, but keep the rule.
    if (unit.ability.kind === 'mend' && unit.cooldown === 0) {
      for (const ally of livingUnits(state, unit.side)) {
        if (ally.hp <= ally.maxHp - 8 && Math.abs(ally.x - tile.x) + Math.abs(ally.y - tile.y) <= 2) {
          consider({ score: base + 18, x: tile.x, y: tile.y, action: 'mend', targetId: ally.id });
        }
      }
    }
    if ((unit.ability.kind === 'volley' || unit.ability.kind === 'nova') && unit.cooldown === 0) {
      const area = scoreAreaAbility(state, unit, tile.x, tile.y);
      if (area) consider({ score: base + area.score, x: tile.x, y: tile.y, action: 'area', cx: area.cx, cy: area.cy });
    }
    for (const hero of heroes) {
      if (!inRange(state, unit, tile.x, tile.y, hero)) continue;
      consider({
        score: base + scoreAttackFrom(state, unit, tile.x, tile.y, hero),
        x: tile.x, y: tile.y, action: 'attack', targetId: hero.id,
      });
      if (unit.ability.kind === 'slam' && unit.cooldown === 0) {
        const neighbours = heroes.filter((h) => h !== hero && manhattan(h, hero) === 1).length;
        if (neighbours) {
          consider({
            score: base + scoreAttackFrom(state, unit, tile.x, tile.y, hero) + neighbours * 9,
            x: tile.x, y: tile.y, action: 'slam', targetId: hero.id,
          });
        }
      }
    }
    // No shot from here: advance toward the nearest hero, preferring cover.
    consider({ score: base - 6, x: tile.x, y: tile.y, action: 'wait' });
  }
  return best;
}

export function runEnemyActivation(state, unit) {
  const plan = planEnemyActivation(state, unit);
  if (!plan) { waitAction(state); return 'waits'; }
  if (unit.ability.kind === 'frenzy' && unit.cooldown === 0 && plan.action === 'attack') {
    // Frenzy first only when it cannot be punished this round — simple rule:
    // use it when healthy and a hero is already in reach.
    if (unit.hp > unit.maxHp * 0.7 && livingUnits(state, 'hero').some((h) => manhattan(unit, h) <= unit.move)) {
      useInstantAbility(state, unit);
      return 'frenzies';
    }
  }
  moveActiveUnit(state, plan.x, plan.y);
  if (plan.action === 'attack') commitAttack(state, plan.targetId);
  else if (plan.action === 'area') useAreaAbility(state, unit, plan.cx, plan.cy);
  else if (plan.action === 'slam' || plan.action === 'mend') useTargetAbility(state, unit, plan.targetId);
  else waitAction(state);
  return plan.action;
}
