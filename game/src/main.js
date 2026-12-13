// Ember Banner Tactics — input, turn flow and wiring: mouse and keyboard
// drive the battle engine, enemy activations run on a readable timer, and
// engine events become floating text and synthesized sound.

import {
  createBattle, activeUnit, moveActiveUnit, undoMove, targetsInRange,
  commitAttack, useInstantAbility, useAreaAbility, useTargetAbility,
  channelShrine, waitAction, aoeTiles,
} from './battle-engine.js';
import { reachableTiles, attackTilesFrom, threatTiles, pathTo, unitAt, terrainAt, manhattan } from './pathfinding-and-ranges.js';
import { forecastCombat } from './combat-forecast.js';
import { runEnemyActivation } from './enemy-ai.js';
import { drawBoard, TILE } from './board-renderer.js';
import {
  renderHeader, renderTurnOrder, logHtml, unitCardHtml, terrainCardHtml,
  previewHtml, actionButtonsHtml, overlayHtml,
} from './interface-panels.js';
import { sfx, toggleMute, isMuted } from './sound-synth.js';
import { stageScreenshot } from './screenshot-staging.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

let state = createBattle(0, 7);
let overlay = 'title';
let hover = null;
let inspectId = null;
let floats = [];
let panelsDirty = true;
let enemyTimer = null;
let resultTimer = null;
let lastEnemySide = false;

const params = new URLSearchParams(location.search);
const staged = params.get('shot') ? stageScreenshot(params.get('shot')) : null;
if (staged) {
  state = staged.state;
  overlay = staged.overlay;
  hover = staged.hover;
  floats = staged.floats || [];
  inspectId = staged.inspectId || null;
} else if (params.get('chapter')) {
  const idx = Math.max(0, Math.min(2, Number(params.get('chapter')) - 1 || 0));
  state = createBattle(idx, 7 + idx);
  overlay = 'intro';
}

function markDirty() { panelsDirty = true; }

function startChapter(index) {
  clearTimeout(enemyTimer);
  clearTimeout(resultTimer);
  state = createBattle(index, 7 + index);
  overlay = 'intro';
  hover = null;
  inspectId = null;
  floats = [];
  markDirty();
}

// --- view model for the renderer -------------------------------------------
function currentView() {
  const unit = activeUnit(state);
  const view = {
    moveTiles: [], attackTiles: [], aoeTiles: [], threatTiles: [],
    path: null, hover, cursor: state.cursor,
    previewTargetId: state.previewTargetId, floats,
    destGhost: state.selectedDest,
  };
  const inspected = state.units.find((u) => u.id === inspectId && u.alive);
  if (inspected && inspected.side === 'foe' && (!unit || inspected !== unit)) {
    view.threatTiles = threatTiles(state, inspected);
  }
  if (unit && unit.side === 'hero' && !overlay && !state.result) {
    if (state.phase === 'move') {
      const reach = reachableTiles(state, unit);
      view.moveTiles = [...reach.tiles.values()];
      view.attackTiles = attackTilesFrom(state, unit, unit.x, unit.y);
      if (hover && reach.tiles.has(hover.x + ',' + hover.y)) {
        view.path = pathTo(reach, unit, hover.x, hover.y);
      }
    } else if (state.phase === 'action' || state.phase === 'preview' || state.phase === 'ability') {
      // Keep the move area visible (from where the unit started) beside the
      // red attack tiles, so the whole decision reads in one glance.
      const origin = state.undoSnapshot || { x: unit.x, y: unit.y };
      const ghost = { ...unit, x: origin.x, y: origin.y };
      view.moveTiles = [...reachableTiles(state, ghost).tiles.values()];
      view.attackTiles = attackTilesFrom(state, unit, unit.x, unit.y);
      if (state.phase === 'ability' && hover
        && (unit.ability.kind === 'volley' || unit.ability.kind === 'nova')) {
        view.aoeTiles = aoeTiles(unit.ability.kind, hover.x, hover.y);
      }
    }
  }
  return view;
}

// --- panels ------------------------------------------------------------------
function renderPanels() {
  renderHeader($('header'), state, isMuted());
  renderTurnOrder($('turn-order'), state);
  const unit = activeUnit(state);
  const side = $('side-panel');
  let html = '';

  if (state.phase === 'preview' && unit) {
    const target = state.units.find((u) => u.id === state.previewTargetId);
    if (target) html += previewHtml(forecastCombat(state, unit, target, unit.x, unit.y));
  } else if (unit && unit.side === 'hero' && !state.result) {
    const targets = state.phase === 'action' ? targetsInRange(state, unit) : [];
    const canChannel = state.phase === 'action'
      && terrainAt(state, unit.x, unit.y)?.shrine
      && state.chapter.objectiveKind === 'seize';
    let abilityHint = '';
    if (state.phase === 'ability') {
      const kind = unit.ability.kind;
      abilityHint = kind === 'volley' ? 'Hover to aim the 3×3 rain of arrows, click to loose. Foes inside take 65% damage and cannot counter.'
        : kind === 'nova' ? 'Hover to aim the burning cross, click to ignite. Centre takes full damage, arms half, all catch Burning.'
        : kind === 'mend' ? 'Click a wounded ally within 2 tiles to restore 12 HP and wash away Burning.'
        : 'Click a foe in range: the strike ignores cover and terrain Defence and doubles the flanking bonus.';
    }
    html += actionButtonsHtml(state, { targets, canChannel, abilityHint });
  } else if (unit && unit.side === 'foe' && !state.result) {
    html += `<section class="card enemy-card"><div class="card-heading">ENEMY TURN</div>
      <p class="hint">◆ ${unit.name} is moving… watch the log: every miss explains itself.</p></section>`;
  } else if (state.result) {
    const s = state.stats;
    html += `<section class="card preview-card"><div class="card-heading">${state.result === 'victory' ? 'VICTORY' : 'DEFEAT'}</div>
      <p class="hint">${state.chapter.title} — ${state.round} rounds, ${s.kills} foes felled,
      ${s.dealt} damage dealt, ${s.taken} taken, ${s.heals} healed.</p></section>`;
  }

  if (unit) html += unitCardHtml(state, unit, unit.side === 'hero' ? 'ACTIVE HERO' : 'ACTING FOE');
  const inspected = state.units.find((u) => u.id === inspectId && u.alive && u !== unit);
  if (inspected) {
    html += unitCardHtml(state, inspected,
      inspected.side === 'foe' ? 'INSPECTED FOE — red wash = its threat zone' : 'INSPECTED HERO');
  } else if (hover && !state.result && state.phase === 'move') {
    html += terrainCardHtml(state, hover.x, hover.y);
  }
  html += logHtml(state);
  side.innerHTML = html;

  const overlayEl = $('overlay');
  if (overlay) {
    overlayEl.innerHTML = overlayHtml(overlay, state);
    overlayEl.classList.add('show');
  } else {
    overlayEl.innerHTML = '';
    overlayEl.classList.remove('show');
  }
  panelsDirty = false;
}

// --- events → floats and sound ------------------------------------------------
function drainEvents() {
  for (const ev of state.events.splice(0)) {
    const now = performance.now();
    if (ev.type === 'damage') {
      floats.push({ x: ev.x, y: ev.y, text: '-' + ev.amount, color: '#ff8a7a', born: now });
      sfx.hit();
    } else if (ev.type === 'miss') {
      floats.push({ x: ev.x, y: ev.y, text: 'MISS', color: '#cfd8e3', born: now });
      sfx.miss();
    } else if (ev.type === 'heal') {
      floats.push({ x: ev.x, y: ev.y, text: '+' + ev.amount, color: '#7be0a3', born: now });
      sfx.heal();
    } else if (ev.type === 'death') {
      floats.push({ x: ev.x, y: ev.y, text: 'FALLEN', color: '#ffd166', big: true, born: now });
      sfx.death();
    } else if (ev.type === 'move') sfx.move();
    else if (ev.type === 'attack') {
      const u = state.units.find((x) => x.id === ev.unitId);
      if (u?.magic) sfx.magic();
      else if (u && u.range[1] > 1) sfx.bow();
      else sfx.blade();
    } else if (ev.type === 'volley') sfx.bow();
    else if (ev.type === 'nova' || ev.type === 'slam' || ev.type === 'channel') sfx.magic();
    else if (ev.type === 'rally') sfx.rally();
    else if (ev.type === 'frenzy') sfx.drum();
  }
  floats = floats.filter((f) => performance.now() - f.born < 1200);
}

// --- turn flow ------------------------------------------------------------------
function afterAction() {
  drainEvents();
  markDirty();
  if (state.result && !overlay) {
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      overlay = state.result;
      if (state.result === 'victory') sfx.victory(); else sfx.defeat();
      markDirty();
    }, 1000);
    return;
  }
  scheduleEnemy();
}

function scheduleEnemy() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'foe' || state.result || overlay) return;
  if (!lastEnemySide) sfx.drum();
  lastEnemySide = true;
  clearTimeout(enemyTimer);
  enemyTimer = setTimeout(() => {
    const acting = activeUnit(state);
    if (acting && acting.side === 'foe' && !state.result) {
      runEnemyActivation(state, acting);
      const next = activeUnit(state);
      if (next && next.side === 'hero') { lastEnemySide = false; sfx.select(); }
      afterAction();
    }
  }, 780);
}

// --- actions ----------------------------------------------------------------------
function beginAbility() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || unit.cooldown > 0) return;
  if (state.phase === 'move') moveActiveUnit(state, unit.x, unit.y); // stay, then act
  if (unit.ability.kind === 'rally' || unit.ability.kind === 'frenzy') {
    useInstantAbility(state, unit);
    afterAction();
    return;
  }
  state.phase = 'ability';
  sfx.select();
  markDirty();
}

function tileClicked(x, y) {
  if (overlay || state.result) return;
  const unit = activeUnit(state);
  const clicked = unitAt(state, x, y);
  state.cursor = { x, y };
  if (!unit || unit.side !== 'hero') {
    if (clicked) { inspectId = clicked.id; markDirty(); }
    return;
  }
  if (state.phase === 'move') {
    const reach = reachableTiles(state, unit);
    if (reach.tiles.has(x + ',' + y) && (!clicked || clicked === unit)) {
      moveActiveUnit(state, x, y);
      inspectId = null;
      sfx.move();
      markDirty();
    } else if (clicked) {
      inspectId = clicked.id;
      sfx.select();
      markDirty();
    }
    return;
  }
  if (state.phase === 'action') {
    if (clicked && clicked.side === 'foe' && targetsInRange(state, unit).includes(clicked)) {
      state.previewTargetId = clicked.id;
      state.phase = 'preview';
      sfx.select();
    } else if (clicked) inspectId = clicked.id;
    markDirty();
    return;
  }
  if (state.phase === 'preview') {
    if (clicked && clicked.id === state.previewTargetId) {
      commitAttack(state, clicked.id);
      afterAction();
    } else if (clicked && clicked.side === 'foe' && targetsInRange(state, unit).includes(clicked)) {
      state.previewTargetId = clicked.id;
      markDirty();
    }
    return;
  }
  if (state.phase === 'ability') {
    const kind = unit.ability.kind;
    if (kind === 'volley' || kind === 'nova') {
      const reach = kind === 'volley' ? 3 : 2;
      if (manhattan(unit, { x, y }) <= reach && useAreaAbility(state, unit, x, y)) afterAction();
    } else if (clicked && useTargetAbility(state, unit, clicked.id)) {
      afterAction();
    }
  }
}

function handleAction(action, id) {
  const unit = activeUnit(state);
  if (action === 'start-campaign') startChapter(0);
  else if (action === 'start-chapter') startChapter(Number(id) || 0);
  else if (action === 'begin-battle') { overlay = null; sfx.rally(); markDirty(); scheduleEnemy(); }
  else if (action === 'next-chapter') startChapter(Math.min(2, state.chapterIndex + 1));
  else if (action === 'restart') startChapter(state.chapterIndex);
  else if (action === 'title') { overlay = 'title'; markDirty(); }
  else if (action === 'help') { overlay = 'help'; markDirty(); }
  else if (action === 'close-help') { overlay = state.result || null; markDirty(); scheduleEnemy(); }
  else if (action === 'mute') { toggleMute(); markDirty(); }
  else if (action === 'ability') beginAbility();
  else if (action === 'cancel-ability') { state.phase = 'action'; markDirty(); }
  else if (action === 'cancel-preview') { state.phase = 'action'; state.previewTargetId = null; markDirty(); }
  else if (action === 'confirm-attack' && state.previewTargetId) {
    commitAttack(state, state.previewTargetId);
    afterAction();
  } else if (action === 'target') {
    state.previewTargetId = Number(id);
    state.phase = 'preview';
    sfx.select();
    markDirty();
  } else if (action === 'undo') {
    if (undoMove(state)) sfx.undo();
    markDirty();
  } else if (action === 'wait' && unit && unit.side === 'hero') {
    if (state.phase === 'move') moveActiveUnit(state, unit.x, unit.y);
    waitAction(state);
    afterAction();
  } else if (action === 'channel' && unit) {
    if (channelShrine(state, unit)) afterAction();
  }
}

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-action]');
  if (btn && !btn.disabled) handleAction(btn.dataset.action, btn.dataset.id);
});

function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((ev.clientX - rect.left) / rect.width) * canvas.width / TILE);
  const y = Math.floor(((ev.clientY - rect.top) / rect.height) * canvas.height / TILE);
  if (x < 0 || y < 0 || x >= state.rows[0].length || y >= state.rows.length) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (ev) => {
  const tile = tileFromEvent(ev);
  if (tile && (!hover || tile.x !== hover.x || tile.y !== hover.y)) {
    hover = tile;
    state.cursor = tile;
    const under = unitAt(state, tile.x, tile.y);
    if (under && under !== activeUnit(state)) inspectId = under.id;
    markDirty();
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; markDirty(); });
canvas.addEventListener('click', (ev) => {
  const tile = tileFromEvent(ev);
  if (tile) tileClicked(tile.x, tile.y);
});

document.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'h') { handleAction(overlay === 'help' ? 'close-help' : 'help'); return; }
  if (k === 'm') { handleAction('mute'); return; }
  if (overlay) {
    if (k === 'enter' || k === ' ') {
      if (overlay === 'title') startChapter(0);
      else if (overlay === 'intro') handleAction('begin-battle');
      else if (overlay === 'victory') handleAction(state.chapterIndex < 2 ? 'next-chapter' : 'restart');
      else if (overlay === 'defeat') handleAction('restart');
      else if (overlay === 'help') handleAction('close-help');
      ev.preventDefault();
    }
    return;
  }
  const cursor = { ...state.cursor };
  if (k === 'arrowleft' || k === 'a') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright' || k === 'd') cursor.x = Math.min(state.rows[0].length - 1, cursor.x + 1);
  else if (k === 'arrowup' || k === 'w') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown' || k === 's') cursor.y = Math.min(state.rows.length - 1, cursor.y + 1);
  else if (k === 'enter') { tileClicked(state.cursor.x, state.cursor.y); ev.preventDefault(); return; }
  else if (k === 'q') { beginAbility(); return; }
  else if (k === 'u') { handleAction('undo'); return; }
  else if (k === ' ') { handleAction('wait'); ev.preventDefault(); return; }
  else if (k === 'escape') {
    if (state.phase === 'preview') handleAction('cancel-preview');
    else if (state.phase === 'ability') handleAction('cancel-ability');
    else if (state.phase === 'action') handleAction('undo');
    return;
  } else return;
  state.cursor = cursor;
  hover = cursor;
  const under = unitAt(state, cursor.x, cursor.y);
  if (under && under !== activeUnit(state)) inspectId = under.id;
  ev.preventDefault();
  markDirty();
});

// --- main loop ---------------------------------------------------------------------
function frame(time) {
  drainEvents();
  if (panelsDirty) renderPanels();
  drawBoard(ctx, state, currentView(), time);
  requestAnimationFrame(frame);
}
renderPanels();
requestAnimationFrame(frame);
if (!overlay) scheduleEnemy();
