// Ember Banner Tactics — canvas rendering of the battlefield: textured
// terrain, hand-drawn unit silhouettes per class, and overlays that tint the
// board without ever hiding it (translucent fills, bright rims, clear icons).

import { terrainAt } from './pathfinding-and-ranges.js';

export const TILE = 64;

const HERO = { cloth: '#1f7a8c', trim: '#ffd166', skin: '#f2c49b', dark: '#14505e' };
const FOE = { cloth: '#8c2f39', trim: '#e8b4a0', skin: '#cbb8a6', dark: '#5c1d24' };

function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainTile(ctx, state, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const t = terrainAt(state, x, y);
  const pal = state.chapter.palette;
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = checker ? pal.ground : pal.groundAlt;
  ctx.fillRect(px, py, TILE, TILE);
  // Mottled earth: a few soft blotches seeded by tile coordinates.
  for (let i = 0; i < 3; i++) {
    const bx = px + 8 + tileHash(x, y, i) * 48;
    const by = py + 8 + tileHash(x, y, i + 9) * 48;
    ctx.fillStyle = tileHash(x, y, i + 20) > 0.5 ? 'rgba(255,235,200,0.07)' : 'rgba(30,18,10,0.10)';
    ctx.beginPath();
    ctx.ellipse(bx, by, 7 + tileHash(x, y, i + 30) * 9, 4 + tileHash(x, y, i + 40) * 5, tileHash(x, y, i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (t.id === 'river') {
    const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    grad.addColorStop(0, '#2e6f8e');
    grad.addColorStop(1, '#1d4e68');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,230,245,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy);
      ctx.stroke();
    }
  } else if (t.id === 'bridge') {
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9a6b40';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.strokeStyle = 'rgba(60,36,16,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * 16, py + 8);
      ctx.lineTo(px + i * 16, py + TILE - 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#7c5327';
    ctx.fillRect(px, py + 4, TILE, 5);
    ctx.fillRect(px, py + TILE - 9, TILE, 5);
  } else if (t.id === 'forest') {
    const trees = [[18, 40, 1], [42, 34, 0.85], [30, 50, 0.7]];
    for (const [tx, ty, s] of trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(px + tx, py + ty + 4, 13 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(px + tx - 2 * s, py + ty - 6 * s, 4 * s, 9 * s);
      for (let layer = 0; layer < 3; layer++) {
        const w = (26 - layer * 6) * s, top = py + ty - 34 * s + layer * 10 * s;
        ctx.fillStyle = layer === 0 ? '#2d5a34' : layer === 1 ? '#37703f' : '#43854c';
        ctx.beginPath();
        ctx.moveTo(px + tx - w / 2, top + 16 * s);
        ctx.lineTo(px + tx, top);
        ctx.lineTo(px + tx + w / 2, top + 16 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,150,60,0.8)';
      ctx.beginPath(); ctx.arc(px + tx + 5 * s, py + ty - 16 * s, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t.id === 'hill') {
    ctx.fillStyle = 'rgba(255,240,210,0.13)';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 38, 28, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(70,48,28,0.65)';
    ctx.lineWidth = 2.5;
    for (const r of [24, 16, 8]) {
      ctx.beginPath();
      ctx.moveTo(px + 32 - r, py + 46);
      ctx.lineTo(px + 32, py + 46 - r * 1.15);
      ctx.lineTo(px + 32 + r, py + 46);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8dcc4';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 24); ctx.lineTo(px + 32, py + 15); ctx.lineTo(px + 38, py + 24);
    ctx.closePath(); ctx.fill();
  } else if (t.id === 'ruin') {
    // Fallen columns: a tall broken pillar, a snapped stump, rubble between.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 56, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c2b49c';
    ctx.fillRect(px + 38, py + 18, 13, 36);
    ctx.fillRect(px + 10, py + 36, 13, 18);
    ctx.fillStyle = '#a3947a';
    ctx.fillRect(px + 35, py + 12, 19, 7);
    ctx.fillRect(px + 7, py + 51, 19, 5);
    ctx.fillRect(px + 35, py + 51, 19, 5);
    ctx.strokeStyle = 'rgba(80,68,50,0.75)';
    ctx.lineWidth = 1.8;
    for (const fx of [42, 47]) {
      ctx.beginPath(); ctx.moveTo(px + fx, py + 20); ctx.lineTo(px + fx, py + 50); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(px + 12, py + 38); ctx.lineTo(px + 19, py + 48); ctx.stroke();
    ctx.fillStyle = '#b3a48a';
    ctx.beginPath(); ctx.ellipse(px + 29, py + 53, 9, 4.5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + 22, py + 47, 6, 3.5, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (t.id === 'wall') {
    ctx.fillStyle = '#3d3a44';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = '#4c4856';
    ctx.fillRect(px + 2, py + 2, TILE - 4, 14);
    ctx.strokeStyle = 'rgba(16,14,22,0.9)';
    ctx.lineWidth = 2;
    for (const yy of [18, 34, 50]) {
      ctx.beginPath(); ctx.moveTo(px + 2, py + yy); ctx.lineTo(px + TILE - 2, py + yy); ctx.stroke();
    }
    for (const [vx, vy] of [[20, 2], [44, 18], [20, 34], [44, 50]]) {
      ctx.beginPath(); ctx.moveTo(px + vx, py + vy); ctx.lineTo(px + vx, py + vy + 16); ctx.stroke();
    }
  } else if (t.id === 'shrine') {
    const glow = 0.65 + Math.sin(time / 450) * 0.25;
    const grad = ctx.createRadialGradient(px + 32, py + 32, 4, px + 32, py + 32, 34);
    grad.addColorStop(0, `rgba(255,190,80,${0.75 * glow})`);
    grad.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = '#d9c9a3';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + 32, py + 34, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#8d7c5c';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillRect(px + 32 + Math.cos(a) * 20 - 3, py + 34 + Math.sin(a) * 20 - 5, 6, 10);
    }
    drawFlame(ctx, px + 32, py + 38, 1.15, time);
  } else if (t.id === 'vent') {
    ctx.strokeStyle = 'rgba(40,24,16,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 48); ctx.lineTo(px + 26, py + 34); ctx.lineTo(px + 34, py + 44); ctx.lineTo(px + 52, py + 26);
    ctx.stroke();
    const glow = 0.55 + Math.sin(time / 380 + x) * 0.3;
    ctx.strokeStyle = `rgba(255,${120 + Math.floor(glow * 60)},40,${glow})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 48); ctx.lineTo(px + 26, py + 34); ctx.lineTo(px + 34, py + 44); ctx.lineTo(px + 52, py + 26);
    ctx.stroke();
    drawFlame(ctx, px + 32, py + 30, 0.55, time + x * 200);
  }

  ctx.strokeStyle = 'rgba(24,16,10,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

export function drawFlame(ctx, cx, baseY, scale, time) {
  const flicker = Math.sin(time / 130 + cx) * 2;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  const layers = [['#ff6b35', 13, 30], ['#ffa53a', 9, 22], ['#ffe08a', 5, 14]];
  for (const [color, w, h] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.quadraticCurveTo(-w / 2, -h * 0.55, flicker * 0.4, -h);
    ctx.quadraticCurveTo(w / 2, -h * 0.55, w / 2, 0);
    ctx.quadraticCurveTo(0, 4, -w / 2, 0);
    ctx.fill();
  }
  ctx.restore();
}

// One silhouette per class: shield, spear, bow, tall hat, rune hood, axe,
// club, horns, crown — readable at a glance, even shrunk into a thumbnail.
function drawUnitFigure(ctx, unit, cx, cy, time) {
  const pal = unit.side === 'hero' ? HERO : FOE;
  const bob = Math.sin(time / 500 + unit.id * 1.7) * 1.2;
  const big = unit.glyph === 'club' || unit.glyph === 'warden' ? 1.18 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(big, big);

  // Shadow and cloak body.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.cloth;
  ctx.beginPath();
  ctx.moveTo(-13, 20);
  ctx.quadraticCurveTo(-15, -4, -8, -12);
  ctx.lineTo(8, -12);
  ctx.quadraticCurveTo(15, -4, 13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.lineTo(-4, 20); ctx.quadraticCurveTo(-6, 0, -8, -12); ctx.lineTo(-11, -6);
  ctx.closePath(); ctx.fill();
  // Belt and trim.
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-10, 7, 20, 3.4);
  ctx.beginPath(); ctx.arc(0, 8.7, 2.6, 0, Math.PI * 2); ctx.fill();

  // Head.
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(0, -18, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40,26,18,0.9)';
  ctx.beginPath(); ctx.arc(-2.8, -18.5, 1.15, 0, Math.PI * 2); ctx.arc(2.8, -18.5, 1.15, 0, Math.PI * 2); ctx.fill();

  const g = unit.glyph;
  if (g === 'shield') {
    // Plumed helm, tower shield with the ember sigil, banner pole behind.
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, 18); ctx.lineTo(-14, -34); ctx.stroke();
    ctx.fillStyle = '#1f7a8c';
    ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(2, -29); ctx.lineTo(-14, -22); ctx.closePath(); ctx.fill();
    drawFlame(ctx, -9, -25, 0.32, time);
    ctx.fillStyle = '#c7ccd6';
    ctx.beginPath(); ctx.arc(0, -21, 8.6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.quadraticCurveTo(9, -32, 6, -25); ctx.quadraticCurveTo(2, -29, 0, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#31556e';
    roundRect(ctx, 4, -10, 17, 27, 5); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; roundRect(ctx, 4, -10, 17, 27, 5); ctx.stroke();
    drawFlame(ctx, 12.5, 8, 0.55, time);
  } else if (g === 'spear') {
    ctx.strokeStyle = '#7a5327'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(17, -30); ctx.stroke();
    ctx.fillStyle = '#e9edf2';
    ctx.beginPath(); ctx.moveTo(17, -38); ctx.lineTo(22, -26); ctx.lineTo(13, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(0, -38); ctx.lineTo(8, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.moveTo(-3, -24); ctx.lineTo(0, -32); ctx.lineTo(3, -24); ctx.closePath(); ctx.fill();
  } else if (g === 'bow') {
    // Hood and a tall curved bow with a nocked arrow.
    ctx.fillStyle = unit.side === 'hero' ? '#2d5a34' : '#4a4448';
    ctx.beginPath(); ctx.arc(0, -19, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(8, -10); ctx.lineTo(-8, -10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(15, -4, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,240,225,0.9)'; ctx.lineWidth = 1.4;
    const bx = 15 + Math.cos(1.25) * 19, by = Math.sin(1.25) * 19;
    ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(bx, -4 + by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(24, -4); ctx.stroke();
    ctx.fillStyle = '#e9edf2';
    ctx.beginPath(); ctx.moveTo(30, -4); ctx.lineTo(23, -7.5); ctx.lineTo(23, -0.5); ctx.closePath(); ctx.fill();
  } else if (g === 'flame' || g === 'hex') {
    if (g === 'flame') {
      ctx.fillStyle = '#5b3a8c';
      ctx.beginPath(); ctx.moveTo(-11, -23); ctx.lineTo(11, -23); ctx.lineTo(3, -44); ctx.quadraticCurveTo(8, -38, 6, -34); ctx.lineTo(-2, -40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-11, -25, 22, 3.4);
    } else {
      ctx.strokeStyle = '#d8cfc0'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(-7, -24); ctx.quadraticCurveTo(-16, -32, -14, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -24); ctx.quadraticCurveTo(16, -32, 14, -40); ctx.stroke();
      ctx.fillStyle = '#3a3340';
      ctx.beginPath(); ctx.arc(0, -22, 9.4, Math.PI, 0); ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(14, -26); ctx.stroke();
    drawFlame(ctx, 14, -24, g === 'flame' ? 0.85 : 0.7, time + unit.id * 90);
    if (g === 'hex') {
      ctx.fillStyle = 'rgba(190,240,255,0.85)';
      ctx.beginPath(); ctx.arc(14, -34, 4.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g === 'rune') {
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.arc(0, -19, 10.4, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(9, -9); ctx.lineTo(-9, -9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(15, -12, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15, -19); ctx.lineTo(15, -5); ctx.moveTo(9, -16); ctx.lineTo(15, -12); ctx.lineTo(21, -16); ctx.stroke();
    ctx.fillStyle = 'rgba(140,230,190,0.9)';
    ctx.beginPath(); ctx.arc(15, -12, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (g === 'axe') {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(8, 14); ctx.lineTo(20, -20); ctx.stroke();
    ctx.fillStyle = '#c7ccd6';
    ctx.beginPath();
    ctx.moveTo(20, -24); ctx.quadraticCurveTo(33, -18, 30, -4); ctx.quadraticCurveTo(24, -10, 18, -9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.beginPath(); ctx.arc(0, -23, 8.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9, -24, 18, 3.4);
  } else if (g === 'club') {
    ctx.fillStyle = pal.dark;
    ctx.beginPath(); ctx.ellipse(-14, -8, 8, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -8, 8, 10, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(24, -18); ctx.stroke();
    ctx.fillStyle = '#7a5327';
    ctx.beginPath(); ctx.ellipse(26, -22, 8, 12, 0.5, 0, Math.PI * 2); ctx.fill();
    drawFlame(ctx, 26, -14, 0.6, time);
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(-9, -27, 18, 6);
  } else if (g === 'warden') {
    ctx.fillStyle = '#2e2a33';
    ctx.beginPath(); ctx.moveTo(-15, 20); ctx.quadraticCurveTo(-18, -8, -9, -14); ctx.lineTo(9, -14); ctx.quadraticCurveTo(18, -8, 15, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b4a0';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 - 3, -25); ctx.lineTo(i * 6, -38 - (2 - Math.abs(i)) * 3); ctx.lineTo(i * 6 + 3, -25);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(16, -28); ctx.stroke();
    drawFlame(ctx, 16, -26, 1.05, time);
    ctx.fillStyle = '#ff7b54';
    ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, view, time) {
  const cx = unit.x * TILE + TILE / 2;
  const cy = unit.y * TILE + TILE / 2 + 4;
  const isActive = state.activeId === unit.id && state.phase !== 'over';
  const dimmed = unit.acted && !isActive;

  // Team ring under the unit: teal-gold for heroes, crimson for foes.
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(64,200,220,0.95)' : 'rgba(255,90,90,0.95)';
  ctx.lineWidth = isActive ? 4 : 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 21, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isActive) {
    const pulse = 24 + Math.sin(time / 220) * 3;
    ctx.strokeStyle = 'rgba(255,209,102,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, pulse, pulse * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 52); ctx.lineTo(cx + 7, cy - 52); ctx.lineTo(cx, cy - 42);
    ctx.closePath(); ctx.fill();
  }
  if (view.previewTargetId === unit.id) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(cx, cy - 4, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.55;
  drawUnitFigure(ctx, unit, cx, cy, time);
  ctx.restore();

  // Status pips: flame for Burning, chevron for Rallied, fang for Frenzied.
  let pipX = cx - 20;
  if (unit.status.burn > 0) { drawFlame(ctx, pipX, cy - 18, 0.5, time); pipX += 13; }
  if (unit.status.rallied) {
    ctx.fillStyle = '#7be0a3';
    ctx.beginPath(); ctx.moveTo(pipX, cy - 26); ctx.lineTo(pipX + 6, cy - 32); ctx.lineTo(pipX + 12, cy - 26); ctx.lineTo(pipX + 6, cy - 28.4); ctx.closePath(); ctx.fill();
    pipX += 15;
  }
  if (unit.status.frenzied) {
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('!', pipX, cy - 22);
  }
  if (unit.boss) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
    ctx.strokeText('★ BOSS', cx, cy - 46);
    ctx.fillText('★ BOSS', cx, cy - 46);
    ctx.textAlign = 'left';
  }

  // HP bar with numbers — exact health, never a guess.
  const barW = 46, barX = cx - barW / 2, barY = cy + 25;
  ctx.fillStyle = 'rgba(10,8,6,0.78)';
  roundRect(ctx, barX - 1.5, barY - 1.5, barW + 3, 10, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c472' : frac > 0.25 ? '#ffb347' : '#ff5a5a';
  if (frac > 0) { roundRect(ctx, barX, barY, barW * frac, 7, 2.5); ctx.fill(); }
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
  const label = `${unit.hp}/${unit.maxHp}`;
  ctx.strokeText(label, cx, barY + 6.4);
  ctx.fillText(label, cx, barY + 6.4);
  ctx.textAlign = 'left';
}

function overlayTiles(ctx, tiles, fill, rim) {
  for (const t of tiles) {
    const px = t.x * TILE, py = t.y * TILE;
    ctx.fillStyle = fill;
    ctx.fillRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  }
}

export function drawBoard(ctx, state, view, time) {
  const w = state.rows[0].length * TILE;
  const h = state.rows.length * TILE;
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < state.rows.length; y++) {
    for (let x = 0; x < state.rows[0].length; x++) drawTerrainTile(ctx, state, x, y, time);
  }

  // Overlays first, units above them: ranges tint the ground, never bury it.
  if (view.threatTiles?.length) overlayTiles(ctx, view.threatTiles, 'rgba(255,70,70,0.09)', 'rgba(255,90,90,0.28)');
  if (view.moveTiles?.length) overlayTiles(ctx, view.moveTiles, 'rgba(70,160,255,0.27)', 'rgba(150,210,255,0.95)');
  if (view.attackTiles?.length) overlayTiles(ctx, view.attackTiles, 'rgba(255,60,60,0.30)', 'rgba(255,120,110,0.95)');
  if (view.aoeTiles?.length) overlayTiles(ctx, view.aoeTiles, 'rgba(255,150,40,0.45)', 'rgba(255,210,110,1)');

  // The path the active unit will walk to the hovered square.
  if (view.path?.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = view.path[view.path.length - 1];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(last.x * TILE + 32, last.y * TILE + 32, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Destination ghost while choosing an action.
  if (view.destGhost) {
    const px = view.destGhost.x * TILE, py = view.destGhost.y * TILE;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.4;
    roundRect(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 8);
    ctx.stroke();
  }

  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, view, time);

  // Keyboard cursor / mouse hover frame.
  const cursor = view.hover || view.cursor;
  if (cursor && state.phase !== 'over') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    roundRect(ctx, cursor.x * TILE + 3, cursor.y * TILE + 3, TILE - 6, TILE - 6, 7);
    ctx.stroke();
  }

  // Floating combat text: damage, misses, heals.
  for (const f of view.floats || []) {
    const age = (time - f.born) / 1100;
    if (age < 0 || age > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `900 ${f.big ? 30 : 23}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const fx = f.x * TILE + 32, fy = f.y * TILE + 6 - age * 34;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}
