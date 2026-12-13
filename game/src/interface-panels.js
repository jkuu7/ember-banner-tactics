// Ember Banner Tactics — DOM interface around the canvas: chapter header,
// the visible initiative order, unit cards, the exact combat preview with
// its counter-attack warning, action buttons and the battle log.

import { TERRAIN, STATUS } from './classes-and-terrain.js';
import { activeUnit, livingUnits, initiativeOrder } from './battle-engine.js';
import { terrainAt } from './pathfinding-and-ranges.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderHeader(el, state, muted) {
  const foes = livingUnits(state, 'foe').length;
  const heroes = livingUnits(state, 'hero').length;
  el.innerHTML = `
    <div class="brand"><span class="brand-flame">◆</span> EMBER BANNER TACTICS</div>
    <div class="chapter-line">
      <strong>${esc(state.chapter.title)}</strong>
      <span class="objective">🎯 ${esc(state.chapter.objective)}</span>
      <span class="counts">Round ${state.round} · Heroes ${heroes} · Foes ${foes}</span>
    </div>
    <div class="header-buttons">
      <button data-action="help" title="How to play (H)">? Help</button>
      <button data-action="mute" title="Toggle sound (M)">${muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      <button data-action="restart" title="Restart this chapter">↻ Restart</button>
    </div>`;
}

// The initiative bar: who acts now, who is next, who already went.
export function renderTurnOrder(el, state) {
  const order = initiativeOrder(state);
  const active = activeUnit(state);
  const chips = order.map((u) => {
    const cls = [
      'turn-chip', u.side,
      u === active ? 'active' : '',
      u.acted && u !== active ? 'acted' : '',
    ].join(' ');
    const frac = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
    return `<div class="${cls}" title="${esc(u.name)} — ${esc(u.className)}, Speed ${u.spd}, HP ${u.hp}/${u.maxHp}">
      <span class="chip-name">${u === active ? '▶ ' : ''}${esc(u.short)}</span>
      <span class="chip-hp"><i style="width:${frac}%"></i></span>
      <span class="chip-num">${u.hp}</span>
    </div>`;
  }).join('<span class="turn-arrow">›</span>');
  el.innerHTML = `<span class="turn-label">TURN ORDER<br><small>by Speed</small></span><div class="turn-chips">${chips}</div>`;
}

function hpBar(unit) {
  const frac = Math.max(0, Math.round((unit.hp / unit.maxHp) * 100));
  const color = frac > 50 ? '#58c472' : frac > 25 ? '#ffb347' : '#ff5a5a';
  return `<div class="hpbar"><i style="width:${frac}%;background:${color}"></i><span>${unit.hp} / ${unit.maxHp} HP</span></div>`;
}

function statusPips(unit) {
  const pips = [];
  if (unit.status.burn > 0) pips.push(`<span class="pip burn" title="${STATUS.burn.note}">🔥 Burning ${unit.status.burn}</span>`);
  if (unit.status.rallied) pips.push(`<span class="pip good" title="${STATUS.rallied.note}">▲ Rallied</span>`);
  if (unit.status.frenzied) pips.push(`<span class="pip bad" title="${STATUS.frenzied.note}">! Frenzied</span>`);
  if (unit.boss) pips.push('<span class="pip boss">★ BOSS</span>');
  return pips.join(' ');
}

export function unitCardHtml(state, unit, heading) {
  if (!unit) return '';
  const tile = terrainAt(state, unit.x, unit.y);
  const range = unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`;
  return `<section class="card unit-card ${unit.side}">
    <div class="card-heading">${esc(heading)}</div>
    <div class="unit-name">${esc(unit.name)} <small>${esc(unit.className)}</small></div>
    ${hpBar(unit)}
    <div class="stat-grid">
      <span>⚔ Atk <b>${unit.atk}${unit.magic ? ' (magic)' : ''}</b></span>
      <span>🛡 Def <b>${unit.def}</b></span>
      <span>➤ Move <b>${unit.move}</b></span>
      <span>◎ Range <b>${range}</b></span>
      <span>🎯 Hit <b>${unit.hit}</b></span>
      <span>✦ Crit <b>${unit.crit}%</b></span>
    </div>
    <div class="weapon-line">${esc(unit.weapon)} · standing on ${esc(tile.name)}</div>
    <div class="ability-line">✨ <b>${esc(unit.ability.name)}</b>${unit.cooldown ? ` <em>(ready in ${unit.cooldown})</em>` : ''}<br><small>${esc(unit.ability.blurb)}</small></div>
    <div class="pips">${statusPips(unit)}</div>
  </section>`;
}

export function terrainCardHtml(state, x, y) {
  const tile = terrainAt(state, x, y);
  if (!tile) return '';
  return `<section class="card terrain-card">
    <div class="card-heading">TERRAIN</div>
    <div class="unit-name">${esc(tile.name)}</div>
    <div class="terrain-note">${esc(tile.note)}</div>
  </section>`;
}

// The exact preview: my numbers, the counter I would eat, and every modifier
// that produced them — no hidden maths, ever.
export function previewHtml(fc, abilityName = null) {
  const counter = fc.counter
    ? `<div class="counter-warning">⚠ Counter-attack: <b>${fc.counter.hit}%</b> to hit you for
       <b>${fc.counter.dmg}</b> (crit ${fc.counter.critDmg})${fc.counter.lethal ? ' — <b class="lethal">that would kill you!</b>' : ''}</div>`
    : `<div class="no-counter">✓ No counter-attack — they cannot reach you from there.</div>`;
  const notes = fc.notes.length
    ? `<ul class="forecast-notes">${fc.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  return `<section class="card preview-card">
    <div class="card-heading">${abilityName ? esc(abilityName.toUpperCase()) : 'ATTACK PREVIEW'}</div>
    <div class="preview-versus">
      <div><b>${esc(fc.attacker.name)}</b><small>${esc(fc.attacker.className)}</small>${hpBar(fc.attacker)}</div>
      <div class="versus-arrow">⚔<br>▶</div>
      <div><b>${esc(fc.defender.name)}</b><small>${esc(fc.defender.className)}</small>${hpBar(fc.defender)}</div>
    </div>
    <div class="preview-numbers">
      <span class="big-hit">${fc.hit}%<small>to hit</small></span>
      <span class="big-dmg">${fc.dmg}<small>damage${fc.lethal ? ' — LETHAL' : ''}</small></span>
      <span class="big-crit">${fc.crit}%<small>crit → ${fc.critDmg}</small></span>
    </div>
    ${counter}${notes}
    <div class="button-row">
      <button class="primary" data-action="confirm-attack">⚔ Strike! (Enter)</button>
      <button data-action="cancel-preview">Back (Esc)</button>
    </div>
  </section>`;
}

export function actionButtonsHtml(state, ctx) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || state.result) return '';
  const abilityReady = unit.cooldown === 0;
  const abilityBtn = `<button data-action="ability" ${abilityReady ? '' : 'disabled'}
    title="${esc(unit.ability.blurb)}">✨ ${esc(unit.ability.name)}${abilityReady ? ' (Q)' : ` — ${unit.cooldown} round${unit.cooldown > 1 ? 's' : ''}`}</button>`;
  if (state.phase === 'move') {
    return `<section class="card actions-card">
      <div class="card-heading">${esc(unit.name.toUpperCase())} TO MOVE</div>
      <p class="hint">Blue tiles are reachable (terrain costs apply). Red tiles are where
      ${esc(unit.short)} could strike from here. Hover a tile to see the path, click to move.
      Click ${esc(unit.name)} to stay put.</p>
      <div class="button-row">${abilityBtn}<button data-action="wait">Hold position (Space)</button></div>
    </section>`;
  }
  if (state.phase === 'action') {
    const targetBtns = ctx.targets.map((t) =>
      `<button class="target-btn" data-action="target" data-id="${t.id}">⚔ ${esc(t.name)} · ${t.hp} HP</button>`).join('');
    return `<section class="card actions-card">
      <div class="card-heading">CHOOSE AN ACTION</div>
      ${ctx.targets.length
        ? `<p class="hint">Click a foe in the red tiles (or below) to preview the exact
           hit, damage and counter-attack before committing.</p><div class="target-list">${targetBtns}</div>`
        : '<p class="hint">No foe in range from here.</p>'}
      <div class="button-row">
        ${abilityBtn}
        ${ctx.canChannel ? '<button class="primary" data-action="channel">🔥 Channel the Ember!</button>' : ''}
        <button data-action="wait">Wait (Space)</button>
        <button data-action="undo">↩ Undo move (U)</button>
      </div>
    </section>`;
  }
  if (state.phase === 'ability') {
    return `<section class="card actions-card">
      <div class="card-heading">${esc(unit.ability.name.toUpperCase())}</div>
      <p class="hint">${esc(ctx.abilityHint || unit.ability.blurb)}</p>
      <div class="button-row"><button data-action="cancel-ability">Cancel (Esc)</button>
      <button data-action="undo">↩ Undo move (U)</button></div>
    </section>`;
  }
  return '';
}

export function logHtml(state) {
  const lines = state.log.slice(-3).map((entry) =>
    `<div class="log-line ${entry.kind}">${esc(entry.text)}</div>`).join('');
  return `<section class="card log-card"><div class="card-heading">BATTLE LOG</div>${lines}</section>`;
}

export function overlayHtml(kind, state, extra = {}) {
  if (kind === 'title') {
    return `<div class="overlay-panel title-panel">
      <div class="title-flame">◆</div>
      <h1>EMBER BANNER<br>TACTICS</h1>
      <p class="title-sub">Three maps. Five heroes. One last ember worth dying for —
      preferably the other side does the dying.</p>
      <div class="title-features">
        <span>◆ Terrain that changes the plan</span>
        <span>🎯 Exact hit / damage / counter previews</span>
        <span>⚔ Flanking, volleys, novas &amp; a banner to rally round</span>
      </div>
      <button class="primary big" data-action="start-campaign">▶ Begin Chapter 1 — The Silt Ford</button>
      <div class="title-chapters">
        <button data-action="start-chapter" data-id="0">Ch.1 Rout</button>
        <button data-action="start-chapter" data-id="1">Ch.2 Seize the Shrine</button>
        <button data-action="start-chapter" data-id="2">Ch.3 Kill the Warden</button>
      </div>
      <p class="title-keys">Mouse + keyboard · Arrows move cursor · Enter select · Q ability ·
      U undo move · Space wait · H help · M mute</p>
    </div>`;
  }
  if (kind === 'intro') {
    return `<div class="overlay-panel">
      <h2>${esc(state.chapter.title)}</h2>
      <p class="objective-big">🎯 ${esc(state.chapter.objective)}</p>
      <p>${esc(state.chapter.intro)}</p>
      <button class="primary big" data-action="begin-battle">▶ To battle</button>
    </div>`;
  }
  if (kind === 'victory' || kind === 'defeat') {
    const s = state.stats;
    const last = state.chapterIndex >= 2;
    return `<div class="overlay-panel ${kind}-panel">
      <h2>${kind === 'victory' ? (last ? '🏆 THE EMBER IS FREE' : '🏆 VICTORY') : '💀 THE BANNER FALLS'}</h2>
      <p>${kind === 'victory'
        ? (last ? 'The Warden is ash, the shrine burns bright, and the valley can breathe again. Campaign complete!'
          : esc(state.chapter.title) + ' — won in ' + state.round + ' rounds.')
        : 'Every hero is down. The ember gutters… but a banner can always be raised again.'}</p>
      <div class="result-stats">
        <span>Rounds <b>${state.round}</b></span>
        <span>Foes felled <b>${s.kills}</b></span>
        <span>Damage dealt <b>${s.dealt}</b></span>
        <span>Damage taken <b>${s.taken}</b></span>
        <span>Healing <b>${s.heals}</b></span>
        <span>Misses <b>${s.misses}</b></span>
      </div>
      <div class="button-row center">
        ${kind === 'victory' && !last ? '<button class="primary big" data-action="next-chapter">▶ Next chapter</button>' : ''}
        <button class="big" data-action="restart">${kind === 'victory' ? '↻ Replay chapter' : '↻ Try again'}</button>
        <button class="big" data-action="title">Title screen</button>
      </div>
    </div>`;
  }
  if (kind === 'help') {
    const terrainRows = Object.values(TERRAIN).map((t) =>
      `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.note)}</td></tr>`).join('');
    return `<div class="overlay-panel help-panel">
      <h2>How to play</h2>
      <p>Units act one at a time in <b>Speed order</b> (the bar up top). On a hero's turn:
      click a <span class="swatch blue"></span> blue tile to move, then attack a foe in the
      <span class="swatch red"></span> red tiles, use the hero's ✨ ability, or Wait.
      Every attack shows its exact <b>Hit %, damage, crit and the counter-attack</b> before you commit,
      and <b>Undo move (U)</b> takes a move back until you act.</p>
      <p><b>Flanking:</b> each ally standing beside your target adds +10 Hit and +2 Damage (max two).
      <b>Cover</b> only stops shots, not blades. Magic halves armour. Burning ticks for 3 HP
      at the start of the victim's turn. The enemy plans with the same forecast you read.</p>
      <table class="terrain-table">${terrainRows}</table>
      <p class="title-keys">Arrows/WASD cursor · Enter select/confirm · Q ability · U undo ·
      Space wait · Esc back · H help · M mute</p>
      <button class="primary big" data-action="close-help">Back to battle</button>
    </div>`;
  }
  return '';
}
