// Bamboo Banner — input, animation and the turn loop.
// Rules live in world.js; this file turns clicks and keys into rule calls
// and animates the events those calls return, one foe at a time.

import { BOARD_X, BOARD_Y, BOONS, COLS, ROWS, TILE } from './config.js';
import {
  G, alive, beginPlayerTurn, checkEnd, computeReach, computeSkillTiles, forecast,
  key, planEnemyTurn, reseed, say, skillReady, startCampaign, startChapter,
  strike, targetsInRange, unitAt, useSkill,
} from './world.js';
import { burst, currentButtons, draw, floater, fx, ring, tileCenter } from './render.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
G.mouse = null;
G.hoverPath = null;
G.attackTiles = new Set();
G.forecastTarget = null;

const params = new URLSearchParams(location.search);
reseed(Number(params.get('seed')) || 20261214);
const shot = params.get('shot');
if (!shot || !applyShot(shot, Number(params.get('seed')) || 7)) {
  startCampaign();
  G.screen = 'title';
  G.banner = null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let animating = false;

function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  G.mouse = { x, y };
  const tx = Math.floor((x - BOARD_X) / TILE);
  const ty = Math.floor((y - BOARD_Y) / TILE);
  return tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
}
function buttonAt(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  return currentButtons().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function selectUnit(unit) {
  G.selected = unit; G.mode = 'idle'; G.forecast = null; G.forecastTarget = null;
  G.movedFrom = null;
  const { reach, paths } = computeReach(unit);
  G.reach = reach; G.paths = paths;
  G.cursor = { x: unit.x, y: unit.y };
  sfx.select();
}
function clearSelection() {
  G.selected = null; G.mode = 'idle'; G.reach = new Map(); G.paths = new Map();
  G.forecast = null; G.forecastTarget = null; G.movedFrom = null; G.hoverPath = null;
}

async function animatePath(unit, path) {
  if (!path || path.length < 2) { unit.px = unit.x; unit.py = unit.y; return; }
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]; const to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + ((to.x - from.x) * s) / steps;
      unit.py = from.y + ((to.y - from.y) * s) / steps - Math.sin((s / steps) * Math.PI) * 0.14;
      await sleep(26);
    }
  }
  unit.px = unit.x; unit.py = unit.y;
}

async function animateEvents(events) {
  for (const ev of events) {
    if (ev.type === 'hit' || ev.type === 'miss') {
      const a = tileCenter(ev.from.px, ev.from.py); const b = tileCenter(ev.to.px, ev.to.py);
      if (ev.from.maxR > 1 || ev.rain) {
        fx.projectiles.push({ x0: a.x, y0: a.y - 24, x1: b.x, y1: b.y - 18, t: 0, dur: 0.34, arc: 64, color: ev.rain ? '#e3ccff' : '#ffe9b8' });
        sfx.bow();
        await sleep(360);
      } else {
        const dx = Math.sign(b.x - a.x) * 26; const dy = Math.sign(b.y - a.y) * 14;
        ev.from.px += dx / TILE; ev.from.py += dy / TILE;
        sfx.swing();
        await sleep(150);
        ev.from.px = ev.from.x; ev.from.py = ev.from.y;
      }
      if (ev.type === 'hit') {
        sfx.hit(ev.crit);
        burst(b.x, b.y - 14, ev.crit ? '#ffe27a' : '#ff9d9d', ev.crit ? 26 : 15, ev.crit ? 210 : 145);
        floater(b.x, b.y - 52, (ev.crit ? 'CRIT ' : '') + '-' + ev.dmg, ev.crit ? '#ffe27a' : '#ffffff', ev.crit ? 36 : 30);
        if (ev.flank) floater(b.x, b.y - 86, 'FLANK!', '#8fe388', 24);
        G.shake = ev.crit ? 0.7 : 0.35;
      } else {
        sfx.miss();
        floater(b.x, b.y - 52, 'MISS', '#bcd8ff', 28);
        floater(b.x, b.y - 84, ev.why, '#d8e8ff', 17);
      }
      await sleep(330);
    } else if (ev.type === 'ko') {
      const c = tileCenter(ev.unit.px, ev.unit.py);
      sfx.ko();
      burst(c.x, c.y - 10, ev.unit.side === 'player' ? '#9fd0ff' : '#f2b544', 30, 190);
      floater(c.x, c.y - 58, 'DOWN!', '#ffe27a', 32);
      ring(c.x, c.y + 28, '#ffe27a');
      await sleep(420);
    } else if (ev.type === 'heal') {
      const c = tileCenter(ev.unit.px, ev.unit.py);
      sfx.heal();
      burst(c.x, c.y - 16, '#8fe388', 18, 95);
      floater(c.x, c.y - 54, '+' + ev.amount + ' HP', '#8fe388', 29);
      await sleep(360);
    } else if (ev.type === 'stun') {
      const c = tileCenter(ev.unit.px, ev.unit.py);
      sfx.bell();
      floater(c.x, c.y - 58, 'STUNNED', '#ffe27a', 27);
      ring(c.x, c.y + 28, '#ffe27a');
      await sleep(360);
    } else if (ev.type === 'rain') {
      const c = tileCenter(ev.x, ev.y);
      burst(c.x, c.y - 30, '#e3ccff', 26, 170);
      await sleep(200);
    } else if (ev.type === 'guard') {
      const c = tileCenter(ev.unit.px, ev.unit.py);
      ring(c.x, c.y + 28, '#9fd0ff');
      floater(c.x, c.y - 58, 'GUARD +3 DEF', '#9fd0ff', 24);
      await sleep(320);
    }
  }
  for (const u of G.units) u.flash = 0;
}

async function afterAction(unit) {
  unit.acted = true;
  const ended = checkEnd();
  clearSelection();
  if (ended === 'victory') { sfx.win(); return; }
  if (ended === 'defeat') { sfx.lose(); return; }
  if (alive('player').every((u) => u.acted)) await enemyPhase();
}

async function enemyPhase() {
  if (G.screen !== 'battle') return;
  G.phase = 'enemy'; clearSelection();
  G.banner = { text: 'Enemy Turn', sub: 'Hold the line, little banner', t: 0 };
  sfx.turn();
  await sleep(850);
  for (const foe of alive('enemy')) {
    if (G.screen !== 'battle') return;
    const plan = planEnemyTurn(foe);
    G.cursor = { x: foe.x, y: foe.y };
    await animatePath(foe, plan.path);
    if (plan.strikeTarget && plan.strikeTarget.hp > 0) {
      await animateEvents(strike(foe, plan.strikeTarget));
    } else if (plan.events && plan.events.length) {
      await animateEvents(plan.events);
    }
    const ended = checkEnd();
    if (ended) { if (ended === 'defeat') sfx.lose(); else sfx.win(); return; }
    await sleep(160);
  }
  for (const foe of alive('enemy')) foe.acted = false;
  beginPlayerTurn();
  sfx.turn();
}

async function doAttack(unit, target) {
  animating = true;
  G.mode = 'idle'; G.forecast = null;
  await animateEvents(strike(unit, target));
  animating = false;
  await afterAction(unit);
}
async function doSkill(unit, tx, ty) {
  animating = true;
  G.mode = 'idle';
  if (unit.cls === 'bellblade') sfx.bell();
  await animateEvents(useSkill(unit, tx, ty));
  animating = false;
  await afterAction(unit);
}

function openAttack(unit) {
  const targets = targetsInRange(unit);
  if (!targets.length) {
    say(unit.moved ? `${unit.name} has no foe in range — Wait, or Undo the move.` : `${unit.name} must move closer first (blue tiles).`);
    return;
  }
  G.mode = 'attack';
  G.attackTiles = new Set(targets.map((t) => key(t.x, t.y)));
}
function openSkill(unit) {
  if (!skillReady(unit)) return;
  if (unit.cls === 'shieldcat') { doSkill(unit, unit.x, unit.y); return; }
  G.skillTiles = computeSkillTiles(unit);
  if (!G.skillTiles.size) { say(`${unit.name}'s skill has no valid target right now.`); return; }
  G.mode = 'skill';
}

async function handleButton(id) {
  ensureAudio();
  if (id === 'start') { startCampaign(); sfx.turn(); return; }
  if (id === 'help') { G.help = !G.help; return; }
  if (id === 'mute') { G.muted = !G.muted; return; }
  if (id === 'danger') { G.danger = !G.danger; sfx.select(); return; }
  if (id === 'next') {
    if (G.screen === 'victory') {
      const pool = BOONS.filter((b) => !G.boons.includes(b.id));
      G.boonChoices = pool.slice(0, 3);
      // rotate by chapter so choices vary between runs of the campaign
      G.boonChoices = [pool[G.chapter % pool.length], pool[(G.chapter + 2) % pool.length], pool[(G.chapter + 4) % pool.length]]
        .filter((b, i, arr) => arr.indexOf(b) === i);
      G.screen = 'boon';
    } else { startCampaign(); }
    return;
  }
  if (id.startsWith('boon:')) {
    G.boons.push(id.slice(5));
    startChapter(G.chapter + 1);
    sfx.win();
    return;
  }
  const sel = G.selected;
  if (!sel || animating) return;
  if (id === 'attack') openAttack(sel);
  else if (id === 'skill') openSkill(sel);
  else if (id === 'wait') { say(`${sel.name} waits, watching the bamboo.`); await afterAction(sel); }
  else if (id === 'undo' && G.movedFrom) {
    sel.x = G.movedFrom.x; sel.y = G.movedFrom.y; sel.px = sel.x; sel.py = sel.y;
    sel.moved = false; G.movedFrom = null; G.mode = 'idle';
    const { reach, paths } = computeReach(sel);
    G.reach = reach; G.paths = paths;
    say(`${sel.name} slips back — move undone.`);
  } else if (id === 'endturn' && G.phase === 'player' && !animating) {
    animating = true;
    await enemyPhase();
    animating = false;
  }
}

async function handleTile(tile) {
  if (G.screen !== 'battle' || G.phase !== 'player' || animating) return;
  const clicked = unitAt(tile.x, tile.y);
  const sel = G.selected;
  if (G.mode === 'attack' && sel && clicked && clicked.side === 'enemy' && G.attackTiles.has(key(tile.x, tile.y))) {
    await doAttack(sel, clicked); return;
  }
  if (G.mode === 'skill' && sel && G.skillTiles.has(key(tile.x, tile.y))) {
    await doSkill(sel, tile.x, tile.y); return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) { selectUnit(clicked); return; }
  if (sel && !sel.acted && G.mode === 'idle' && !sel.moved && G.reach.has(key(tile.x, tile.y))) {
    if (tile.x === sel.x && tile.y === sel.y) { G.mode = 'moved'; return; }
    const path = G.paths.get(key(tile.x, tile.y));
    G.movedFrom = { x: sel.x, y: sel.y };
    sel.x = tile.x; sel.y = tile.y; sel.moved = true; G.mode = 'moved';
    animating = true;
    await animatePath(sel, path);
    animating = false;
    const targets = targetsInRange(sel);
    say(targets.length ? `${sel.name} can strike — Attack, Skill, or Wait.` : `${sel.name} moved. Skill, Wait, or Undo.`);
    return;
  }
  if (clicked && clicked.side === 'enemy' && sel && !sel.acted) {
    // Forecast from the best reachable tile, even before moving.
    let best = null;
    for (const k of G.reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(clicked.x - x) + Math.abs(clicked.y - y);
      if (d >= sel.minR && d <= sel.maxR) { best = { x, y }; break; }
    }
    if (best) {
      G.forecast = forecast(sel, clicked, best.x, best.y);
      G.forecastTarget = clicked;
      say(`Forecast from the marked tile — move there, then Attack.`);
      return;
    }
  }
  if (!clicked) clearSelection();
}

canvas.addEventListener('pointermove', (e) => {
  const tile = tileFromEvent(e);
  G.hover = tile;
  if (tile) {
    G.cursor = tile;
    const sel = G.selected;
    G.hoverPath = sel && G.mode === 'idle' && !sel.moved ? (G.paths.get(key(tile.x, tile.y)) || null) : null;
    const hovered = unitAt(tile.x, tile.y);
    if (sel && hovered && hovered.side === 'enemy' && (G.mode === 'attack' || G.mode === 'moved')) {
      const d = Math.abs(hovered.x - sel.x) + Math.abs(hovered.y - sel.y);
      if (d >= sel.minR && d <= sel.maxR) { G.forecast = forecast(sel, hovered); G.forecastTarget = hovered; }
    } else if (G.mode !== 'attack') {
      // keep a forecast pinned only while aiming
      if (!hovered || hovered.side !== 'enemy') { /* leave last forecast readable */ }
    }
  }
});
canvas.addEventListener('pointerdown', async (e) => {
  ensureAudio();
  if (G.help) { G.help = false; return; }
  const button = buttonAt(e);
  if (button && !button.disabled) { await handleButton(button.id); return; }
  const tile = tileFromEvent(e);
  if (tile) await handleTile(tile);
});

window.addEventListener('keydown', async (e) => {
  const k = e.key.toLowerCase();
  ensureAudio();
  if (k === 'h') { G.help = !G.help; return; }
  if (G.help && k === 'escape') { G.help = false; return; }
  if (G.screen === 'title' && (k === 'enter' || k === ' ')) { startCampaign(); return; }
  if (G.screen !== 'battle' || animating) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: null };
  if (k === 'd') { G.danger = !G.danger; return; }
  if (moves[k]) {
    const [dx, dy] = moves[k];
    G.cursor = { x: Math.max(0, Math.min(COLS - 1, G.cursor.x + dx)), y: Math.max(0, Math.min(ROWS - 1, G.cursor.y + dy)) };
    G.hover = G.cursor;
    e.preventDefault();
    return;
  }
  if (k === 'enter' || k === ' ') { await handleTile(G.cursor); e.preventDefault(); return; }
  if (k === 'escape') {
    if (G.mode === 'attack' || G.mode === 'skill') { G.mode = G.selected && G.selected.moved ? 'moved' : 'idle'; G.forecast = null; }
    else clearSelection();
    return;
  }
  if (k === 'tab') {
    e.preventDefault();
    const ready = alive('player').filter((u) => !u.acted);
    if (ready.length) {
      const idx = G.selected ? ready.indexOf(G.selected) : -1;
      selectUnit(ready[(idx + 1) % ready.length]);
    }
    return;
  }
  if (k === 'e' && G.phase === 'player') { animating = true; await enemyPhase(); animating = false; return; }
  if (k === 'm') { G.muted = !G.muted; return; }
  if (k === 'r') { startCampaign(); return; }
  const sel = G.selected;
  if (sel && !sel.acted && G.phase === 'player') {
    if (k === '1') openAttack(sel);
    else if (k === '2') openSkill(sel);
    else if (k === '3') await afterAction(sel);
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  draw(ctx, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
