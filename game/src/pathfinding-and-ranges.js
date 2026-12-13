// Ember Banner Tactics — grid geometry: movement reach, paths, attack ranges
// and line of sight. Pure functions over the battle state, so the headless
// playtest in Node exercises exactly what the browser draws.

import { TERRAIN } from './classes-and-terrain.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || y >= state.rows.length || x >= state.rows[0].length) return null;
  return TERRAIN[state.rows[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies may be passed through, foes block the
// way entirely, and nobody may stop on an occupied tile.
export function reachableTiles(state, unit) {
  const best = new Map();
  const cameFrom = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, 0);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = terrainAt(state, nx, ny);
      if (!t || t.blocked) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      if (cost < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), cost);
        cameFrom.set(key(nx, ny), key(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  const tiles = new Map();
  for (const [k, cost] of best) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant !== unit) continue; // may pass an ally, never share a tile
    tiles.set(k, { x, y, cost });
  }
  return { tiles, cameFrom };
}

export function pathTo(reach, unit, x, y) {
  const path = [];
  let k = key(x, y);
  const start = key(unit.x, unit.y);
  while (k && k !== start) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = reach.cameFrom.get(k);
  }
  path.unshift({ x: unit.x, y: unit.y });
  return path;
}

// A hill stretches bows and brands by one tile; melee weapons gain nothing.
export function effectiveRange(state, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = unit.range;
  const hill = terrainAt(state, fromX, fromY)?.rangeBonus && hi > 1 ? 1 : 0;
  return [lo, hi + hill];
}

export function inRange(state, unit, fromX, fromY, target) {
  const [lo, hi] = effectiveRange(state, unit, fromX, fromY);
  const d = Math.abs(fromX - target.x) + Math.abs(fromY - target.y);
  return d >= lo && d <= hi && hasLineOfSight(state, fromX, fromY, target.x, target.y);
}

// Bresenham between tile centres; only basalt walls stop a shot, so forests
// give cover instead of invisibility.
export function hasLineOfSight(state, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (let guard = 0; guard < 64; guard++) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && terrainAt(state, x, y)?.id === 'wall') return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return true;
}

// Every tile a unit could strike from a given square — drawn as the red
// overlay, and used by the AI to know where it would be shot back.
export function attackTilesFrom(state, unit, fromX, fromY) {
  const [lo, hi] = effectiveRange(state, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < state.rows.length; y++) {
    for (let x = 0; x < state.rows[0].length; x++) {
      const d = Math.abs(fromX - x) + Math.abs(fromY - y);
      if (d >= lo && d <= hi && hasLineOfSight(state, fromX, fromY, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}

// The union of attack tiles from every square the unit can reach: its full
// threat zone, shown when you inspect an enemy.
export function threatTiles(state, unit) {
  const seen = new Set();
  const reach = reachableTiles(state, unit);
  for (const tile of reach.tiles.values()) {
    for (const t of attackTilesFrom(state, unit, tile.x, tile.y)) seen.add(key(t.x, t.y));
  }
  return [...seen].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
}
