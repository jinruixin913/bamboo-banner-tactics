// Bamboo Banner — all canvas painting: terrain, animal silhouettes, HUD.
// Reads G from world.js and the fx queues main.js fills; decides nothing.

import { BOARD_X, BOARD_Y, CHAPTERS, CLASSES, COLS, PANEL_X, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { G, alive, key, skillReady, terrainAt, tileChar, turnOrder, unitAt } from './world.js';

export const fx = { particles: [], floaters: [], projectiles: [], rings: [] };

export function burst(x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283; const v = speed * (0.35 + Math.random() * 0.85);
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.55 + Math.random() * 0.4, t: 0, color, r: 2 + Math.random() * 3.5 });
  }
}
export function floater(x, y, text, color = '#fff', size = 30) {
  fx.floaters.push({ x, y, text, color, size, t: 0 });
}
export function ring(x, y, color) { fx.rings.push({ x, y, color, t: 0 }); }

export const tileCenter = (x, y) => ({ x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 });

function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(24,30,38,0.92)') {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  rr(ctx, x, y, w, h, 14); ctx.strokeStyle = 'rgba(255,214,140,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#f5efe2', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = 20) {
  ctx.font = `600 ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  const words = s.split(' '); let line = ''; let yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { text(ctx, line, x, yy, size, color, 'left', 600); line = w; yy += lh; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 600);
  return yy + lh;
}

// Buttons main.js hit-tests; render.js draws exactly these rectangles.
export function currentButtons() {
  const b = [];
  if (G.screen === 'title') {
    b.push({ id: 'start', x: 440, y: 560, w: 400, h: 64, label: 'Raise the Banner — Start' });
    b.push({ id: 'help', x: 540, y: 640, w: 200, h: 44, label: 'How to play (H)' });
    return b;
  }
  if (G.screen === 'boon') {
    G.boonChoices.forEach((boon, i) => b.push({ id: 'boon:' + boon.id, x: 190 + i * 310, y: 250, w: 280, h: 300, label: boon.name }));
    return b;
  }
  if (G.screen === 'victory' || G.screen === 'defeat' || G.screen === 'campaign') {
    b.push({ id: 'next', x: 470, y: 540, w: 340, h: 62, label: G.screen === 'victory' ? 'Choose a boon →' : 'Play again' });
    return b;
  }
  if (G.screen !== 'battle') return b;
  b.push({ id: 'danger', x: 1012, y: 18, w: 118, h: 40, label: G.danger ? 'Danger: ON' : 'Danger (D)' });
  b.push({ id: 'help', x: 1142, y: 18, w: 54, h: 40, label: '?' });
  b.push({ id: 'mute', x: 1204, y: 18, w: 54, h: 40, label: G.muted ? 'Muted' : 'Sound' });
  const sel = G.selected;
  if (sel && G.phase === 'player' && !sel.acted) {
    const skill = CLASSES[sel.cls].skill;
    b.push({ id: 'attack', x: PANEL_X + 18, y: 486, w: 196, h: 52, label: 'Attack', disabled: G.mode === 'idle' && !sel.moved ? false : false });
    b.push({ id: 'skill', x: PANEL_X + 226, y: 486, w: 196, h: 52, label: skill ? (skillReady(sel) ? skill.name : `${skill.name} (${sel.cd})`) : 'Skill', disabled: !skillReady(sel) });
    b.push({ id: 'wait', x: PANEL_X + 18, y: 550, w: 196, h: 52, label: 'Wait' });
    b.push({ id: 'undo', x: PANEL_X + 226, y: 550, w: 196, h: 52, label: 'Undo move', disabled: !G.movedFrom });
  }
  b.push({ id: 'endturn', x: PANEL_X + 18, y: 618, w: 404, h: 58, label: G.phase === 'player' ? `End Turn ${G.turn}  (E)` : 'Enemy turn…', disabled: G.phase !== 'player' });
  return b;
}

function drawBackdrop(ctx) {
  const chapter = CHAPTERS[G.chapter];
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, chapter.sky[0]); grad.addColorStop(1, chapter.sky[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const night = G.chapter === 2;
  ctx.fillStyle = night ? '#f4ecd2' : 'rgba(255,244,200,0.95)';
  ctx.beginPath(); ctx.arc(1180, 86, night ? 34 : 44, 0, 6.283); ctx.fill();
  if (night) { ctx.fillStyle = chapter.sky[0]; ctx.beginPath(); ctx.arc(1196, 76, 30, 0, 6.283); ctx.fill(); }
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 3, 9) * VIEW_W; const h = 130 + hash(i, 5, 4) * 190;
    ctx.strokeStyle = night ? 'rgba(20,34,40,0.55)' : 'rgba(46,94,62,0.4)';
    ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, VIEW_H); ctx.quadraticCurveTo(x + 14, VIEW_H - h * 0.6, x + 26, VIEW_H - h); ctx.stroke();
    ctx.lineWidth = 3;
    for (let j = 0; j < 4; j++) {
      const ly = VIEW_H - h + j * 26;
      ctx.beginPath(); ctx.moveTo(x + 24, ly); ctx.quadraticCurveTo(x + 58, ly - 12, x + 84, ly + 4); ctx.stroke();
    }
  }
}

function drawTile(ctx, x, y) {
  const px = BOARD_X + x * TILE; const py = BOARD_Y + y * TILE;
  const ch = tileChar(x, y); const night = G.chapter === 2;
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#8fbf6f' : '#84b465';
  if (night) base = checker ? '#4d6b63' : '#456258';
  if (G.chapter === 1) base = checker ? '#a9bd6d' : '#9db363';
  if (ch === 'R') base = night ? '#33567e' : '#4d93c4';
  if (ch === '=') base = '#a87c50';
  if (ch === 'H') base = night ? '#6d6a72' : '#b3a284';
  if (ch === 'X') base = night ? '#565b66' : '#8d9299';
  if (ch === 'S') base = night ? '#7a6a4d' : '#d9c184';
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(30,45,30,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  const cx = px + TILE / 2; const cy = py + TILE / 2;
  if (ch === '.' || ch === 'F') {
    ctx.strokeStyle = night ? 'rgba(190,230,190,0.35)' : 'rgba(52,110,52,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 10 + hash(x, y, i) * 58; const gy = py + 14 + hash(y, x, i + 8) * 52;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 3, gy - 9, gx + 7, gy - 12); ctx.stroke();
    }
    if (ch === 'F') for (let i = 0; i < 7; i++) {
      const fx0 = px + 12 + hash(x, y, i + 20) * 54; const fy0 = py + 12 + hash(y, x, i + 30) * 54;
      ctx.fillStyle = ['#f2a7c3', '#f7d154', '#ffffff'][i % 3];
      for (let p = 0; p < 5; p++) { ctx.beginPath(); ctx.arc(fx0 + Math.cos(p * 1.257) * 4, fy0 + Math.sin(p * 1.257) * 4, 3.4, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = '#e8873a'; ctx.beginPath(); ctx.arc(fx0, fy0, 2.6, 0, 6.283); ctx.fill();
    }
  } else if (ch === 'B') {
    for (let i = 0; i < 5; i++) {
      const bx = px + 14 + i * 13 + hash(x, y, i) * 6; const bh = 52 + hash(y, x, i) * 20;
      ctx.strokeStyle = night ? '#2e5d46' : '#3e7d4e'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(bx, py + TILE - 4); ctx.lineTo(bx + 3, py + TILE - bh); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,50,30,0.55)'; ctx.lineWidth = 2;
      for (let s = 1; s < 4; s++) { const sy = py + TILE - (bh * s) / 4; ctx.beginPath(); ctx.moveTo(bx - 3, sy); ctx.lineTo(bx + 6, sy); ctx.stroke(); }
      ctx.strokeStyle = night ? '#3f7d5c' : '#57a05e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx + 3, py + TILE - bh); ctx.quadraticCurveTo(bx + 20, py + TILE - bh - 8, bx + 30, py + TILE - bh + 4); ctx.stroke();
    }
  } else if (ch === 'R') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 24; const off = Math.sin(G.time * 1.6 + x + i * 2) * 5;
      ctx.beginPath(); ctx.moveTo(px + 8 + off, wy); ctx.quadraticCurveTo(px + 26 + off, wy - 7, px + 44 + off, wy);
      ctx.quadraticCurveTo(px + 58 + off, wy + 6, px + 70 + off, wy); ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#8a6238';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 19, TILE - 6, 13);
    ctx.fillStyle = 'rgba(60,38,18,0.8)';
    ctx.fillRect(px + 8, py, 6, TILE); ctx.fillRect(px + TILE - 14, py, 6, TILE);
  } else if (ch === 'H') {
    ctx.fillStyle = night ? '#7d7a84' : '#c4b596';
    ctx.beginPath(); ctx.moveTo(px + 8, py + TILE - 10); ctx.lineTo(cx, py + 14); ctx.lineTo(px + TILE - 8, py + TILE - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(cx - 11, py + 30); ctx.lineTo(cx, py + 14); ctx.lineTo(cx + 11, py + 30); ctx.lineTo(cx + 4, py + 26); ctx.lineTo(cx, py + 32); ctx.lineTo(cx - 5, py + 25); ctx.closePath(); ctx.fill();
  } else if (ch === 'X') {
    ctx.fillStyle = night ? '#6a707c' : '#a6abb3';
    ctx.beginPath(); ctx.moveTo(px + 14, py + TILE - 8); ctx.lineTo(px + 20, py + 30); ctx.lineTo(cx, py + 16);
    ctx.lineTo(px + TILE - 16, py + 34); ctx.lineTo(px + TILE - 10, py + TILE - 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,45,55,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, py + 16); ctx.lineTo(cx - 6, py + 44); ctx.lineTo(cx + 8, py + 58); ctx.stroke();
  } else if (ch === 'S') {
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    glow.addColorStop(0, 'rgba(255,196,80,0.75)'); glow.addColorStop(1, 'rgba(255,196,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(px - 14, py - 14, TILE + 28, TILE + 28);
    ctx.fillStyle = '#7a4a2b'; ctx.fillRect(cx - 4, cy - 2, 8, 32);
    ctx.fillStyle = '#f7c948'; rr(ctx, cx - 15, cy - 34, 30, 34, 8); ctx.fill();
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 2.5; rr(ctx, cx - 15, cy - 34, 30, 34, 8); ctx.stroke();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, cy - 17, 7 + Math.sin(G.time * 3) * 1.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#b3402e'; ctx.beginPath(); ctx.moveTo(cx - 19, cy - 34); ctx.lineTo(cx, cy - 48); ctx.lineTo(cx + 19, cy - 34); ctx.closePath(); ctx.fill();
  }
}

function drawOverlays(ctx) {
  if (G.danger) {
    ctx.fillStyle = 'rgba(220,50,50,0.20)';
    for (const k of G.threat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  const sel = G.selected;
  if (sel && G.phase === 'player' && !sel.acted && G.mode === 'idle') {
    for (const k of G.reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const px = BOARD_X + x * TILE; const py = BOARD_Y + y * TILE;
      ctx.fillStyle = 'rgba(64,156,255,0.34)'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(190,225,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
    // Attack ring reachable after moving: red corner ticks, board stays readable.
    ctx.strokeStyle = 'rgba(255,84,84,0.95)'; ctx.lineWidth = 4;
    for (const foe of alive('enemy')) {
      const canHit = [...G.reach.keys()].some((k) => {
        const [x, y] = k.split(',').map(Number);
        const d = Math.abs(foe.x - x) + Math.abs(foe.y - y);
        return d >= sel.minR && d <= sel.maxR;
      });
      if (!canHit) continue;
      const px = BOARD_X + foe.x * TILE; const py = BOARD_Y + foe.y * TILE;
      for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [TILE - 4, 4, -1, 1], [4, TILE - 4, 1, -1], [TILE - 4, TILE - 4, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(px + ox + dx * 16, py + oy); ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * 16); ctx.stroke();
      }
    }
    if (G.hoverPath && G.hoverPath.length > 1) {
      ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 5; ctx.setLineDash([2, 10]); ctx.lineCap = 'round';
      ctx.beginPath();
      G.hoverPath.forEach((p, i) => { const c = tileCenter(p.x, p.y); if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y); });
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (G.mode === 'attack' || G.mode === 'skill') {
    const tiles = G.mode === 'skill' ? G.skillTiles : G.attackTiles;
    if (tiles) for (const k of tiles) {
      const [x, y] = k.split(',').map(Number);
      const px = BOARD_X + x * TILE; const py = BOARD_Y + y * TILE;
      ctx.fillStyle = G.mode === 'skill' ? 'rgba(190,110,255,0.38)' : 'rgba(255,70,70,0.38)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  const cur = G.hover || G.cursor;
  if (cur && G.screen === 'battle') {
    const px = BOARD_X + cur.x * TILE; const py = BOARD_Y + cur.y * TILE;
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3.5;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
}

// One animal silhouette per kind; coat/trim personalise the four cats.
export function drawCreature(ctx, unit, cx, cy, s, facing = 1) {
  const kind = CLASSES[unit.cls].kind;
  const coats = { crow: '#2b2f3a', fox: '#d9762e', boar: '#6e5546', snake: '#4e9a51', wolf: '#77808f', tiger: '#e08a2e' };
  const coat = unit.coat || coats[kind] || '#888';
  const trim = unit.trim || (unit.side === 'player' ? '#e5484d' : '#7a1f2b');
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s * facing, s);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 30, 27, 8, 0, 0, 6.283); ctx.fill();
  const body = (x, y, rx, ry, color = coat) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill(); };
  const ear = (x, y, dx, color = coat) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - 17); ctx.lineTo(x + dx + 11, y - 2); ctx.closePath(); ctx.fill(); };
  const eye = (x, y) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 6.283); ctx.fill(); ctx.fillStyle = '#191922'; ctx.beginPath(); ctx.arc(x + 1.4, y, 2.4, 0, 6.283); ctx.fill(); };
  if (kind === 'cat' || kind === 'wolf' || kind === 'tiger' || kind === 'fox') {
    ctx.strokeStyle = coat; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 16); ctx.quadraticCurveTo(-38, 6, -34, -16); ctx.stroke();
    if (kind === 'fox') { ctx.strokeStyle = '#f5efe2'; ctx.beginPath(); ctx.moveTo(-36, -6); ctx.lineTo(-34, -16); ctx.stroke(); }
    body(0, 12, 22, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(4, 18, 12, 12, 0, 0, 6.283); ctx.fill();
    body(6, -14, 19, 17);
    ear(-9, -24, -3); ear(10, -26, 7);
    ctx.fillStyle = 'rgba(244,160,180,0.9)';
    ctx.beginPath(); ctx.moveTo(-8, -26); ctx.lineTo(-10, -36); ctx.lineTo(-2, -27); ctx.closePath(); ctx.fill();
    if (kind === 'tiger') {
      ctx.strokeStyle = '#33241a'; ctx.lineWidth = 4;
      for (const sx of [-14, -4, 6]) { ctx.beginPath(); ctx.moveTo(sx, -2); ctx.lineTo(sx + 4, 12); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(2, -20); ctx.moveTo(10, -29); ctx.lineTo(11, -20); ctx.stroke();
    }
    if (kind === 'fox' || kind === 'wolf') {
      ctx.fillStyle = kind === 'fox' ? '#f5efe2' : '#aeb6c2';
      ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(34, -2); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(32, -2, 3.4, 0, 6.283); ctx.fill();
    } else {
      ctx.fillStyle = '#e58aa5'; ctx.beginPath(); ctx.moveTo(16, -9); ctx.lineTo(21, -6); ctx.lineTo(16, -3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,30,40,0.65)'; ctx.lineWidth = 1.6;
      for (const wy of [-8, -4]) { ctx.beginPath(); ctx.moveTo(15, wy); ctx.lineTo(31, wy - 3); ctx.stroke(); }
    }
    eye(13, -16);
    // scarf + bell for the squad, dark collar for foes
    ctx.fillStyle = trim; rr(ctx, -8, -2, 28, 9, 4); ctx.fill();
    if (unit.cls === 'bellblade') { ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(12, 10, 6.5, 0, 6.283); ctx.fill(); ctx.fillStyle = '#8a5a1d'; ctx.fillRect(7, 11, 10, 2.4); }
    // class weapon, the silhouette tell
    ctx.lineCap = 'round';
    if (unit.cls === 'bellblade' || unit.cls === 'wolf' || unit.cls === 'tiger') {
      ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(20, 12); ctx.lineTo(40, -16); ctx.stroke();
      ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(22, 9); ctx.stroke();
    } else if (unit.cls === 'bowcat' || unit.cls === 'fox') {
      ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(26, 2, 24, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#f5efe2'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(33, -20); ctx.lineTo(33, 24); ctx.stroke();
      ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(40, 2); ctx.stroke();
    } else if (unit.cls === 'shieldcat') {
      ctx.fillStyle = '#31517d'; rr(ctx, 16, -16, 24, 46, 9); ctx.fill();
      ctx.strokeStyle = '#f2b544'; ctx.lineWidth = 3.5; rr(ctx, 16, -16, 24, 46, 9); ctx.stroke();
      ctx.fillStyle = '#f2b544'; ctx.beginPath(); ctx.arc(28, 7, 7, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#31517d'; ctx.beginPath(); ctx.arc(28, 7, 3.6, 0, 6.283); ctx.fill();
    } else if (unit.cls === 'lanterncat') {
      ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(18, 26); ctx.lineTo(28, -26); ctx.stroke();
      const glow = ctx.createRadialGradient(30, -30, 2, 30, -30, 26);
      glow.addColorStop(0, 'rgba(255,205,90,0.95)'); glow.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(30, -30, 26, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#f7c948'; rr(ctx, 21, -42, 18, 22, 6); ctx.fill();
      ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 2; rr(ctx, 21, -42, 18, 22, 6); ctx.stroke();
    }
  } else if (kind === 'crow') {
    body(0, 8, 20, 24);
    ctx.fillStyle = '#454c5e'; ctx.beginPath(); ctx.ellipse(-8, 10, 15, 20, 0.5, 0, 6.283); ctx.fill();
    body(8, -18, 15, 14);
    ctx.fillStyle = '#f2b544'; ctx.beginPath(); ctx.moveTo(19, -20); ctx.lineTo(38, -14); ctx.lineTo(19, -9); ctx.closePath(); ctx.fill();
    eye(13, -20);
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(34, 2); ctx.stroke();
    ctx.strokeStyle = '#f2b544'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, 30); ctx.lineTo(-6, 38); ctx.moveTo(8, 30); ctx.lineTo(10, 38); ctx.stroke();
  } else if (kind === 'boar') {
    body(0, 10, 28, 22);
    body(20, -2, 18, 15);
    ear(8, -14, -2);
    ctx.fillStyle = '#a9826d'; ctx.beginPath(); ctx.ellipse(36, 2, 9, 8, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#5d4636';
    ctx.beginPath(); ctx.arc(33, 0, 2.2, 0, 6.283); ctx.arc(39, 0, 2.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath(); ctx.moveTo(28, 10); ctx.quadraticCurveTo(38, 4, 40, -4); ctx.quadraticCurveTo(33, 2, 30, 12); ctx.closePath(); ctx.fill();
    eye(20, -8);
    ctx.strokeStyle = '#4c382a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const lx of [-16, 12]) { ctx.beginPath(); ctx.moveTo(lx, 26); ctx.lineTo(lx, 38); ctx.stroke(); }
    ctx.fillStyle = trim; rr(ctx, -24, -16, 40, 10, 5); ctx.fill();
  } else if (kind === 'snake') {
    ctx.strokeStyle = coat; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-26, 28); ctx.quadraticCurveTo(16, 34, 8, 12); ctx.quadraticCurveTo(2, -4, 14, -18); ctx.stroke();
    ctx.strokeStyle = '#2f6b35'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-18, 30); ctx.quadraticCurveTo(10, 32, 6, 16); ctx.stroke();
    body(17, -22, 15, 12);
    ctx.fillStyle = '#f7d154'; ctx.beginPath(); ctx.arc(21, -25, 4.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#191922'; ctx.fillRect(20, -29, 2, 8);
    ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(31, -19); ctx.lineTo(42, -17); ctx.moveTo(42, -17); ctx.lineTo(47, -21); ctx.moveTo(42, -17); ctx.lineTo(47, -13); ctx.stroke();
    const glow = ctx.createRadialGradient(-16, -18, 2, -16, -18, 22);
    glow.addColorStop(0, 'rgba(150,255,170,0.9)'); glow.addColorStop(1, 'rgba(150,255,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(-16, -18, 22, 0, 6.283); ctx.fill();
  }
  if (unit.boss) {
    ctx.fillStyle = '#f7c948';
    ctx.beginPath(); ctx.moveTo(-6, -38); ctx.lineTo(-2, -50); ctx.lineTo(4, -40); ctx.lineTo(10, -52); ctx.lineTo(15, -38); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, unit) {
  const c = tileCenter(unit.px, unit.py);
  const bob = Math.sin(G.time * 2.4 + unit.bob) * 2.2;
  const selected = G.selected === unit;
  if (selected) {
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 30, 32, 11, 0, 0, 6.283); ctx.stroke();
  } else if (unit.side === 'player' && !unit.acted && G.phase === 'player') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 30, 29, 10, 0, 0, 6.283); ctx.stroke();
  }
  ctx.save();
  if (unit.acted && unit.side === 'player') ctx.globalAlpha = 0.55;
  if (unit.flash > 0) ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(G.time * 26));
  drawCreature(ctx, unit, c.x, c.y + bob - 4, unit.boss ? 1.08 : 0.92, unit.side === 'player' ? 1 : -1);
  ctx.restore();
  if (unit.guard > 0) text(ctx, '⛨', c.x + 30, c.y - 34, 22, '#9fd0ff', 'center');
  if (unit.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = G.time * 3 + i * 2.09;
      text(ctx, '✦', c.x + Math.cos(a) * 22, c.y - 44 + Math.sin(a) * 6, 18, '#ffe27a', 'center');
    }
  }
  const w = 58; const frac = Math.max(0, unit.hp / unit.maxHp);
  rr(ctx, c.x - w / 2, c.y + 34, w, 9, 4); ctx.fillStyle = 'rgba(10,14,18,0.78)'; ctx.fill();
  rr(ctx, c.x - w / 2 + 1.5, c.y + 35.5, (w - 3) * frac, 6, 3);
  ctx.fillStyle = unit.side === 'player' ? (frac > 0.35 ? '#5ec95e' : '#f2b544') : '#e5484d'; ctx.fill();
  text(ctx, `${unit.hp}`, c.x + w / 2 + 4, c.y + 39, 15, '#ffffff', 'left', 800);
}

function drawTopBar(ctx) {
  panel(ctx, 16, 12, 1248, 54, 'rgba(22,28,36,0.94)');
  text(ctx, '🎋 Bamboo Banner', 34, 40, 27, '#ffe9b8', 'left', 800);
  const chapter = CHAPTERS[G.chapter];
  text(ctx, chapter.title, 300, 31, 19, '#ffffff');
  text(ctx, 'Objective: ' + chapter.objective, 300, 53, 15, '#bcd8c8', 'left', 600);
  const foes = alive('enemy').length;
  text(ctx, `Turn ${G.turn}`, 770, 31, 21, '#ffe27a', 'center', 800);
  text(ctx, G.phase === 'player' ? 'Your phase' : 'Enemy phase', 770, 54, 15, G.phase === 'player' ? '#8fe388' : '#ff9d9d', 'center', 700);
  text(ctx, `Foes left ${foes} · Score ${G.score}`, 925, 40, 17, '#f5efe2', 'center', 700);
}

function drawTurnOrder(ctx) {
  panel(ctx, 16, 74, 792, 54, 'rgba(22,28,36,0.88)');
  text(ctx, 'Turn order', 30, 101, 16, '#ffe9b8');
  const order = turnOrder();
  order.slice(0, 11).forEach((u, i) => {
    const x = 138 + i * 60; const y = 101;
    ctx.save(); if (u.acted) ctx.globalAlpha = 0.38;
    ctx.fillStyle = u.side === 'player' ? '#2e6b46' : '#7a2b33';
    ctx.beginPath(); ctx.arc(x, y, 23, 0, 6.283); ctx.fill();
    ctx.strokeStyle = G.selected === u ? '#ffe27a' : 'rgba(255,255,255,0.6)'; ctx.lineWidth = G.selected === u ? 3.5 : 2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, 21, 0, 6.283); ctx.clip();
    drawCreature(ctx, u, x, y + 8, 0.52, u.side === 'player' ? 1 : -1);
    ctx.restore();
    rr(ctx, x - 22, y + 9, 44, 15, 7); ctx.fillStyle = 'rgba(10,14,18,0.82)'; ctx.fill();
    text(ctx, u.name.split(' ')[0], x, y + 17, 10.5, '#ffffff', 'center', 800);
    ctx.restore();
    if (i < Math.min(order.length, 11) - 1) text(ctx, '›', x + 30, y, 20, 'rgba(255,255,255,0.55)', 'center');
  });
}

function statBox(ctx, label, value, x, y) {
  rr(ctx, x, y, 62, 44, 8); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  text(ctx, label, x + 31, y + 12, 12, '#a9c6b4', 'center', 800);
  text(ctx, String(value), x + 31, y + 31, 20, '#ffffff', 'center', 800);
}

function drawPanel(ctx) {
  panel(ctx, PANEL_X, 74, 432, 632);
  const hoverUnit = G.hover ? unitAt(G.hover.x, G.hover.y) : null;
  const unit = hoverUnit || G.selected || alive('player')[0];
  if (!unit) return;
  const cls = CLASSES[unit.cls];
  ctx.save(); rr(ctx, PANEL_X + 18, 92, 104, 104, 12); ctx.clip();
  const g = ctx.createLinearGradient(0, 92, 0, 196);
  g.addColorStop(0, unit.side === 'player' ? '#3d7a57' : '#7a3a40'); g.addColorStop(1, '#22303a');
  ctx.fillStyle = g; ctx.fillRect(PANEL_X + 18, 92, 104, 104);
  drawCreature(ctx, unit, PANEL_X + 60, 150, 1.18, 1);
  ctx.restore();
  rr(ctx, PANEL_X + 18, 92, 104, 104, 12); ctx.strokeStyle = 'rgba(255,214,140,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, unit.name, PANEL_X + 138, 112, 27, '#ffffff', 'left', 800);
  text(ctx, cls.label + (unit.boss ? ' · BOSS' : ''), PANEL_X + 138, 140, 17, '#ffd98a');
  const frac = Math.max(0, unit.hp / unit.maxHp);
  rr(ctx, PANEL_X + 138, 156, 258, 20, 9); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  rr(ctx, PANEL_X + 140, 158, 254 * frac, 16, 8); ctx.fillStyle = frac > 0.35 ? '#5ec95e' : '#e5484d'; ctx.fill();
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, PANEL_X + 267, 167, 16, '#ffffff', 'center', 800);
  text(ctx, unit.side === 'player' ? (unit.acted ? 'Already acted this turn' : 'Ready to act') : 'Enemy — check Danger (D)',
    PANEL_X + 138, 190, 15, unit.side === 'player' && !unit.acted ? '#8fe388' : '#c9c2b2', 'left', 600);
  const stats = [['MOV', unit.move], ['ATK', unit.atk], ['DEF', unit.def + (unit.guard ? 3 : 0)], ['SPD', unit.spd],
    ['RNG', unit.minR === unit.maxR ? unit.maxR : `${unit.minR}–${unit.maxR}`], ['CRIT', unit.crit + '%']];
  stats.forEach(([label, value], i) => statBox(ctx, label, value, PANEL_X + 18 + i * 68, 210));
  const tile = G.hover || { x: unit.x, y: unit.y };
  const ground = terrainAt(tile.x, tile.y);
  rr(ctx, PANEL_X + 18, 266, 404, 52, 10); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
  text(ctx, `⌖ ${ground.name}`, PANEL_X + 32, 282, 17, '#ffe9b8');
  text(ctx, ground.blurb, PANEL_X + 32, 303, 14.5, '#d8e2d4', 'left', 600);
  if (cls.skill) {
    rr(ctx, PANEL_X + 18, 328, 404, 62, 10);
    ctx.fillStyle = skillReady(unit) ? 'rgba(140,90,220,0.28)' : 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(200,160,255,0.6)'; ctx.lineWidth = 1.6; rr(ctx, PANEL_X + 18, 328, 404, 62, 10); ctx.stroke();
    text(ctx, `✦ ${cls.skill.name}${unit.cd > 0 ? ` — ready in ${unit.cd}` : ' — ready'}`, PANEL_X + 32, 346, 17, '#e3ccff');
    wrap(ctx, cls.skill.blurb, PANEL_X + 32, 368, 380, 14.5, '#e8e2f2', 18);
  }
  if (G.forecast && G.selected) {
    const f = G.forecast; const target = G.forecastTarget;
    rr(ctx, PANEL_X + 18, 398, 404, 80, 10); ctx.fillStyle = 'rgba(180,50,50,0.30)'; ctx.fill();
    ctx.strokeStyle = '#ff9d9d'; ctx.lineWidth = 2; rr(ctx, PANEL_X + 18, 398, 404, 80, 10); ctx.stroke();
    text(ctx, `⚔ ${G.selected.name} → ${target ? target.name : 'foe'}`, PANEL_X + 32, 416, 18, '#ffffff', 'left', 800);
    text(ctx, `Damage ${f.dmg}   Hit ${f.hit}%   Crit ${f.crit}%${f.flank ? '   FLANK +2' : ''}`, PANEL_X + 32, 441, 18, '#ffe27a', 'left', 800);
    text(ctx, f.counter ? `Counter: ${f.counter.dmg} dmg at ${f.counter.hit}% — mind the reply!` : 'No counterattack possible.',
      PANEL_X + 32, 463, 15, '#ffd8d8', 'left', 600);
  } else {
    rr(ctx, PANEL_X + 18, 398, 404, 80, 10); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    text(ctx, G.mode === 'attack' ? 'Choose a red target to strike.' :
      G.mode === 'skill' ? 'Choose a purple tile for the skill.' :
      G.selected ? 'Blue tiles: move · red corners: can strike' : 'Click a cat to see its move range.',
      PANEL_X + 32, 424, 16.5, '#f5efe2', 'left', 700);
    wrap(ctx, 'Flank a foe (ally directly behind it) for +2 damage and +15 hit. Bamboo hides you; hills sharpen aim.',
      PANEL_X + 32, 448, 380, 14.5, '#c9d8c9', 18);
  }
  // battle log under the buttons would crowd; two latest lines sit above End Turn
  const logY = G.selected && !G.selected.acted && G.phase === 'player' ? 612 : 520;
  if (!(G.selected && !G.selected.acted && G.phase === 'player')) {
    G.log.slice(0, 4).forEach((line, i) => wrap(ctx, '• ' + line, PANEL_X + 20, 512 + i * 24, 400, 14.5, i === 0 ? '#ffffff' : '#b9c6ba', 18));
  } else if (G.log[0]) {
    // keep one line visible between action buttons and End Turn
    text(ctx, '', PANEL_X + 20, logY, 13, '#fff');
  }
}

function drawButtons(ctx) {
  for (const b of currentButtons()) {
    if (G.screen === 'boon') continue; // cards draw themselves
    const hover = G.mouse && G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    const primary = b.id === 'start' || b.id === 'next' || b.id === 'endturn';
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = b.disabled ? 'rgba(90,98,108,0.75)' : primary ? (hover ? '#c94f43' : '#b3402e') : hover ? '#3d5a4a' : '#2c463a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,150,0.85)'; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 54 ? 21 : 17, b.disabled ? '#cfd4da' : '#ffffff', 'center', 800);
  }
}

function drawFx(ctx, dt) {
  for (const p of fx.projectiles) {
    p.t += dt / p.dur;
    const x = p.x0 + (p.x1 - p.x0) * p.t;
    const y = p.y0 + (p.y1 - p.y0) * p.t - Math.sin(Math.min(1, p.t) * Math.PI) * p.arc;
    ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - (p.x1 - p.x0) * 0.06, y + 8); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.283); ctx.fill();
  }
  fx.projectiles = fx.projectiles.filter((p) => p.t < 1);
  for (const r of fx.rings) {
    r.t += dt * 2.2;
    ctx.strokeStyle = r.color; ctx.globalAlpha = Math.max(0, 1 - r.t); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 14 + r.t * 46, 7 + r.t * 20, 0, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  fx.rings = fx.rings.filter((r) => r.t < 1);
  for (const p of fx.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
  }
  fx.particles = fx.particles.filter((p) => p.t < p.life);
  for (const f of fx.floaters) {
    f.t += dt;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    ctx.font = `800 ${f.size}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,16,10,0.85)';
    const y = f.y - f.t * 52;
    ctx.strokeText(f.text, f.x, y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
    ctx.restore();
  }
  fx.floaters = fx.floaters.filter((f) => f.t < 1.25);
}

function drawBanner(ctx, dt) {
  if (!G.banner) return;
  G.banner.t += dt;
  const t = G.banner.t;
  if (t > 2.1) { G.banner = null; return; }
  const alpha = t < 0.25 ? t / 0.25 : t > 1.7 ? (2.1 - t) / 0.4 : 1;
  ctx.save(); ctx.globalAlpha = alpha;
  panel(ctx, 190, 268, 620, 118, 'rgba(24,30,38,0.92)');
  text(ctx, G.banner.text, 500, 312, 40, '#ffe9b8', 'center', 800);
  text(ctx, G.banner.sub, 500, 352, 20, '#d8e8d8', 'center', 600);
  ctx.restore();
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(16,24,30,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 250, 64, 780, 620, 'rgba(22,30,38,0.96)');
  text(ctx, '🎋 BAMBOO BANNER 🎋', 640, 138, 54, '#ffe9b8', 'center', 800);
  text(ctx, 'The Little Black Cat Tactics', 640, 184, 27, '#a9d8b4', 'center', 700);
  wrap(ctx, 'Hei the bell-cat and three friends march through bamboo, rivers and lantern light to win back the village bell — one grid, one turn, one clever flank at a time.',
    360, 228, 560, 18, '#f0ead8', 25);
  const squad = alive('player');
  squad.forEach((u, i) => {
    const x = 430 + i * 140;
    drawCreature(ctx, u, x, 360 + Math.sin(G.time * 2.4 + i) * 3, 1.05, 1);
    text(ctx, u.name, x, 414, 19, '#ffffff', 'center', 800);
    text(ctx, CLASSES[u.cls].label, x, 438, 14.5, '#ffd98a', 'center', 600);
  });
  text(ctx, '3 chapters · terrain that matters · skills that combine · a boss on the hill', 640, 486, 18, '#cfe4cf', 'center', 700);
  text(ctx, 'Mouse or WASD + Enter · D danger zone · E end turn · H help', 640, 518, 16, '#a9c6b4', 'center', 600);
}

function drawBoon(ctx) {
  ctx.fillStyle = 'rgba(16,24,30,0.68)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'Chapter cleared! Choose one boon', 640, 120, 40, '#ffe9b8', 'center', 800);
  text(ctx, 'It lasts for the rest of the campaign.', 640, 162, 19, '#d8e8d8', 'center', 600);
  const icons = { bun: '🍞', claw: '🐾', boot: '🥾', bell: '🔔', coat: '🧥', tea: '🍵' };
  currentButtons().forEach((b, i) => {
    const boon = G.boonChoices[i];
    const hover = G.mouse && G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    panel(ctx, b.x, b.y, b.w, b.h, hover ? 'rgba(52,74,58,0.97)' : 'rgba(24,34,42,0.97)');
    text(ctx, icons[boon.icon] || '✦', b.x + b.w / 2, b.y + 74, 58, '#fff', 'center');
    text(ctx, boon.name, b.x + b.w / 2, b.y + 140, 25, '#ffe9b8', 'center', 800);
    wrap(ctx, boon.blurb, b.x + 28, b.y + 186, b.w - 56, 17, '#e8f0e4', 23);
    text(ctx, 'Click to take', b.x + b.w / 2, b.y + b.h - 34, 16, '#8fe388', 'center', 700);
  });
}

function drawEnd(ctx) {
  ctx.fillStyle = 'rgba(16,24,30,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 150, 600, 470, 'rgba(22,30,38,0.96)');
  const title = G.screen === 'campaign' ? '🏆 The Bell Rings Again!' : G.screen === 'victory' ? '🎉 Chapter Cleared!' : '🌧 The Banner Falls…';
  text(ctx, title, 640, 226, 42, '#ffe9b8', 'center', 800);
  if (G.screen !== 'defeat') {
    for (let i = 0; i < 3; i++) text(ctx, i < G.stars ? '★' : '☆', 580 + i * 60, 292, 52, i < G.stars ? '#f7c948' : '#6b7684', 'center');
    text(ctx, `Cleared in ${G.turn} turns (par ${CHAPTERS[G.chapter].par}) · Cats down: ${G.deaths}`, 640, 348, 19, '#e8f0e4', 'center', 600);
  } else {
    wrap(ctx, 'The squad is scattered, but the bamboo remembers. Use cover, flank together, and keep Ling behind Pang.',
      430, 300, 420, 18, '#e8f0e4', 25);
  }
  text(ctx, `Score ${G.score}`, 640, 402, 30, '#ffe27a', 'center', 800);
  text(ctx, G.screen === 'campaign' ? 'Hei rings the bell over the whole valley.' :
    G.screen === 'victory' ? 'A boon awaits before the next chapter.' : 'Try again — every turn can be replayed smarter.',
    640, 446, 18, '#cfe4cf', 'center', 600);
  const squad = alive('player');
  squad.forEach((u, i) => drawCreature(ctx, u, 520 + i * 82, 500, 0.72, 1));
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,16,22,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 70, 700, 580, 'rgba(22,30,38,0.97)');
  text(ctx, 'How to play', 640, 118, 36, '#ffe9b8', 'center', 800);
  const lines = [
    ['Move', 'Click a cat — blue tiles are its move range (terrain costs). Click a tile to go; the dotted line previews the path. Undo is free until you act.'],
    ['Fight', 'Red corner marks show foes you can strike after moving. Hover a foe for the forecast: damage, hit %, crit %, and the counterattack.'],
    ['Flank', 'Attack with an ally directly behind the foe: +2 damage, +15 hit. Positioning wins fights.'],
    ['Terrain', 'Bamboo +2 DEF/+15 avoid · Hill +1 ATK/+10 hit · Shrine heals 5 · River blocks, bridges cross.'],
    ['Skills', 'Bell Chime stuns · Arrow Rain splashes a plus · Banner Guard shields neighbours · Kindle Mend heals 12.'],
    ['Danger', 'Press D to paint every tile foes can strike next turn. End your turn with E. Tab cycles cats.'],
    ['Campaign', 'Three chapters, a boon after each, stars for speed and keeping every cat standing.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 168 + i * 62;
    text(ctx, head, 340, y, 19, '#ffd98a', 'left', 800);
    wrap(ctx, body, 450, y, 500, 16, '#eef3e8', 21);
  });
  text(ctx, 'Click anywhere or press H / Esc to close', 640, 622, 16, '#a9c6b4', 'center', 600);
}

export function draw(ctx, dt) {
  ctx.save();
  if (G.shake > 0) {
    G.shake = Math.max(0, G.shake - dt * 2.4);
    ctx.translate((Math.random() - 0.5) * G.shake * 14, (Math.random() - 0.5) * G.shake * 10);
  }
  drawBackdrop(ctx);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, x, y);
  drawOverlays(ctx);
  const sorted = [...alive()].sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u);
  drawTopBar(ctx);
  drawTurnOrder(ctx);
  drawPanel(ctx);
  drawFx(ctx, dt);
  if (G.screen === 'title') drawTitle(ctx);
  else if (G.screen === 'boon') drawBoon(ctx);
  else if (G.screen === 'victory' || G.screen === 'defeat' || G.screen === 'campaign') drawEnd(ctx);
  drawButtons(ctx);
  drawBanner(ctx, dt);
  if (G.help) drawHelp(ctx);
  ctx.restore();
}
