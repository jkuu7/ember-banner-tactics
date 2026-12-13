// Ember Banner Tactics — the combat forecast: exact Hit / Damage / Crit and
// the counter-attack, computed before anyone commits. The player reads this
// in the preview panel; the enemy AI scores its options with the same code.

import { terrainAt, manhattan } from './pathfinding-and-ranges.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Flanking: every ally of the attacker standing beside the defender (other
// than the attacker) adds +10 Hit and +2 Damage, up to two allies. Standing
// on opposite sides of the foe is worth the same as crowding one side —
// what matters is that the defender cannot watch everyone at once.
export function flankingBonus(state, attacker, defender, fromX, fromY) {
  let allies = 0;
  for (const u of state.units) {
    if (!u.alive || u === attacker || u === defender || u.side !== attacker.side) continue;
    const ux = u === attacker ? fromX : u.x;
    const uy = u === attacker ? fromY : u.y;
    if (Math.abs(ux - defender.x) + Math.abs(uy - defender.y) === 1) allies++;
  }
  const counted = Math.min(allies, 2);
  return { allies: counted, hit: counted * 10, dmg: counted * 2 };
}

export function attackStats(state, attacker, defender, fromX, fromY, opts = {}) {
  const atkTile = terrainAt(state, fromX, fromY);
  const defTile = terrainAt(state, defender.x, defender.y);
  const flank = flankingBonus(state, attacker, defender, fromX, fromY);
  const flankScale = opts.doubleFlank ? 2 : 1;

  let hit = attacker.hit + flank.hit * flankScale;
  const notes = [];
  if (attacker.status.rallied) { hit += 15; notes.push('Rallied +15 Hit'); }
  if (atkTile?.vent) { hit += 10; notes.push('Ember Vent +10 Hit'); }
  if (flank.allies) notes.push(`Flanking ×${flank.allies} +${flank.hit * flankScale} Hit, +${flank.dmg * flankScale} Dmg`);
  if (!opts.ignoreCover && defTile?.cover && manhattan({ x: fromX, y: fromY }, defender) > 1) {
    hit -= defTile.cover;
    notes.push(`${defTile.name} cover −${defTile.cover} Hit`);
  }
  if (defTile?.evade) { hit -= defTile.evade; notes.push(`${defTile.name} −${defTile.evade} Evade`); }
  hit = clamp(hit, 5, 100);

  let atk = attacker.atk + (attacker.status.frenzied ? 4 : 0);
  let guard = attacker.magic ? Math.floor(defender.def / 2) : defender.def;
  if (defender.status.rallied) guard += 2;
  if (defender.status.frenzied) guard -= 2;
  if (!opts.ignoreCover && defTile) guard += defTile.def;
  if (attacker.magic && defTile) notes.push('Magic halves armour');
  if (!opts.ignoreCover && defTile?.def) notes.push(`${defTile.name} +${defTile.def} Def`);
  let dmg = Math.max(1, atk - guard) + flank.dmg * flankScale;
  if (opts.damageScale) dmg = Math.max(1, Math.round(dmg * opts.damageScale));

  let crit = attacker.crit + (atkTile?.vent ? 10 : 0);
  if (atkTile?.vent) notes.push('Ember Vent +10 Crit');
  crit = clamp(crit, 0, 60);
  return { hit, dmg, crit, critDmg: dmg * 2, notes, flankAllies: flank.allies };
}

// The full preview: my strike, then — if the defender survives and can reach
// me with its own weapon — the counter I am volunteering to eat.
export function forecastCombat(state, attacker, defender, fromX, fromY, opts = {}) {
  const mine = attackStats(state, attacker, defender, fromX, fromY, opts);
  let counter = null;
  if (!opts.noCounter) {
    const [lo, hi] = defender.range;
    const d = Math.abs(fromX - defender.x) + Math.abs(fromY - defender.y);
    const hillBonus = terrainAt(state, defender.x, defender.y)?.rangeBonus && hi > 1 ? 1 : 0;
    if (d >= lo && d <= hi + hillBonus) {
      counter = attackStats(state, defender, attacker, defender.x, defender.y);
      // The counter is rolled against the attacker's destination tile, so
      // recompute its cover/evade from where the attacker will be standing.
      const destTile = terrainAt(state, fromX, fromY);
      const base = attackStats(state, defender, { ...attacker, x: fromX, y: fromY }, defender.x, defender.y);
      counter = base;
      if (destTile?.name) counter.destTerrain = destTile.name;
    }
  }
  return {
    attacker, defender, fromX, fromY,
    hit: mine.hit, dmg: mine.dmg, crit: mine.crit, critDmg: mine.critDmg,
    notes: mine.notes, flankAllies: mine.flankAllies,
    lethal: mine.dmg >= defender.hp,
    counter: counter && {
      hit: counter.hit, dmg: counter.dmg, crit: counter.crit, critDmg: counter.critDmg,
      lethal: counter.dmg >= attacker.hp, notes: counter.notes,
    },
  };
}

// Expected damage, for the AI and for sorting the player's target list.
export function expectedDamage(stats) {
  const critShare = stats.crit / 100;
  return (stats.hit / 100) * (stats.dmg * (1 - critShare) + stats.critDmg * critShare);
}
