// Bamboo Banner — the rules. Pure state and decisions; no canvas, no DOM.
// main.js animates what these functions decide, render.js only paints G.

import { CHAPTERS, CLASSES, COLS, ROWS, SQUAD, TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

let seed = 7;
export function reseed(n) { seed = (n >>> 0) || 7; }
export function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
export const roll100 = () => Math.floor(rand() * 100);

export const G = {
  screen: 'title', // title | battle | boon | victory | defeat | campaign
  chapter: 0, turn: 1, phase: 'player', // player | enemy | busy
  units: [], selected: null, hover: null, cursor: { x: 1, y: 3 },
  reach: new Map(), paths: new Map(), danger: false, threat: new Set(),
  mode: 'idle', // idle | moved (choosing action) | attack | skill
  log: [], banner: null, boons: [], boonChoices: [], deaths: 0,
  score: 0, stars: 0, message: '', forecast: null, skillTiles: new Set(),
  movedFrom: null, help: false, muted: false, shake: 0, time: 0,
};

export function terrainAt(x, y) {
  const row = CHAPTERS[G.chapter].map[y];
  return TERRAIN[row ? row[x] : '.'] || TERRAIN['.'];
}
export function tileChar(x, y) { return CHAPTERS[G.chapter].map[y][x]; }
export const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const unitAt = (x, y) => G.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const alive = (side) => G.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const byId = (id) => G.units.find((u) => u.id === id) || null;

function makeUnit(spec, side) {
  const c = CLASSES[spec.cls];
  return {
    id: spec.id || spec.name.toLowerCase().replace(/[^a-z]+/g, '-'),
    name: spec.name, cls: spec.cls, side, x: spec.x, y: spec.y,
    px: spec.x, py: spec.y, // painted position, tweened by main.js
    coat: spec.coat || null, trim: spec.trim || null, boss: !!spec.boss,
    maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, spd: c.spd,
    move: c.move, minR: c.minR, maxR: c.maxR, crit: c.crit,
    acted: false, moved: false, cd: 0, stun: 0, guard: 0, flash: 0, bob: rand() * 6.28,
  };
}

export function applyBoonsTo(unit) {
  for (const b of G.boons) {
    if (b === 'hearts') unit.maxHp += 6;
    if (b === 'claws') unit.atk += 2;
    if (b === 'boots') unit.move += 1;
    if (b === 'bells') unit.crit += 12;
    if (b === 'coats') unit.def += 2;
  }
  unit.hp = unit.maxHp;
}

export function startCampaign() {
  G.boons = []; G.deaths = 0; G.score = 0; G.chapter = 0;
  startChapter(0);
}

export function startChapter(index) {
  G.chapter = index; G.turn = 1; G.phase = 'player'; G.mode = 'idle';
  G.selected = null; G.forecast = null; G.danger = false; G.log = [];
  const squad = SQUAD.map((s) => { const u = makeUnit(s, 'player'); applyBoonsTo(u); return u; });
  const foes = CHAPTERS[index].foes.map((f) => makeUnit(f, 'enemy'));
  G.units = [...squad, ...foes];
  G.screen = 'battle';
  G.banner = { text: CHAPTERS[index].title, sub: CHAPTERS[index].objective, t: 0 };
  say(CHAPTERS[index].intro);
  say('Your turn. Click a cat, then a blue tile to move.');
  refreshThreat();
}

export function say(text) {
  G.log.unshift(text);
  if (G.log.length > 5) G.log.pop();
  G.message = text;
}

// Dijkstra over terrain costs; foes block, allies may be passed but not shared.
export function computeReach(unit) {
  const reach = new Map(); const paths = new Map();
  const start = key(unit.x, unit.y);
  reach.set(start, 0); paths.set(start, [{ x: unit.x, y: unit.y }]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx; const y = cur.y + dy;
      if (!inside(x, y)) continue;
      const t = terrainAt(x, y);
      if (t.cost >= 99) continue;
      const other = unitAt(x, y);
      if (other && other.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (reach.has(k) && reach.get(k) <= cost) continue;
      reach.set(k, cost);
      paths.set(k, [...paths.get(key(cur.x, cur.y)), { x, y }]);
      queue.push({ x, y, cost });
    }
  }
  for (const k of [...reach.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const other = unitAt(x, y);
    if (other && other !== unit) reach.delete(k);
  }
  return { reach, paths };
}

// Every tile any living foe could strike next turn (move + weapon ring).
export function refreshThreat() {
  G.threat = new Set();
  for (const foe of alive('enemy')) {
    const { reach } = computeReach(foe);
    const spots = [...reach.keys()].map((k) => k.split(',').map(Number));
    spots.push([foe.x, foe.y]);
    for (const [sx, sy] of spots) {
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
        const d = Math.abs(x - sx) + Math.abs(y - sy);
        if (d >= foe.minR && d <= foe.maxR) G.threat.add(key(x, y));
      }
    }
  }
}

export function flanked(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x); const dy = Math.sign(defender.y - attacker.y);
  if (!dx && !dy) return false;
  const behind = unitAt(defender.x + dx, defender.y + dy);
  return !!(behind && behind.side === attacker.side && behind !== attacker);
}

export function forecast(attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const ghost = { ...attacker, x: fromX, y: fromY };
  const groundA = terrainAt(fromX, fromY); const groundD = terrainAt(defender.x, defender.y);
  const flank = flanked(ghost, defender);
  const dmg = Math.max(1, attacker.atk + groundA.atk + (flank ? 2 : 0)
    - defender.def - groundD.def - (defender.guard > 0 ? 3 : 0));
  let hit = 92 + groundA.hit - groundD.avoid + (attacker.spd - defender.spd) * 2 + (flank ? 15 : 0);
  if (attacker.side === 'player' && G.boons.includes('bells')) hit += 8;
  hit = clamp(hit, 35, 100);
  const crit = clamp(attacker.crit + Math.max(0, attacker.spd - defender.spd), 0, 60);
  const d = dist(ghost, defender);
  let counter = null;
  if (defender.hp > dmg && d >= defender.minR && d <= defender.maxR) {
    counter = forecastShallow(defender, ghost);
  }
  return { dmg, hit, crit, flank, counter, cover: groundD.avoid, ground: groundD.name };
}
function forecastShallow(attacker, defender) {
  const groundA = terrainAt(attacker.x, attacker.y); const groundD = terrainAt(defender.x, defender.y);
  const dmg = Math.max(1, attacker.atk + groundA.atk - defender.def - groundD.def - (defender.guard > 0 ? 3 : 0));
  const hit = clamp(92 + groundA.hit - groundD.avoid + (attacker.spd - defender.spd) * 2, 35, 100);
  return { dmg, hit, crit: clamp(attacker.crit, 0, 60) };
}

export function targetsInRange(unit, fromX = unit.x, fromY = unit.y) {
  return alive(unit.side === 'player' ? 'enemy' : 'player')
    .filter((t) => { const d = Math.abs(t.x - fromX) + Math.abs(t.y - fromY); return d >= unit.minR && d <= unit.maxR; });
}

// Resolve one strike. Returns an event list main.js turns into animation.
export function strike(attacker, defender, bonusDmg = 0, canCounter = true) {
  const f = forecast(attacker, defender);
  const events = [];
  const hitRoll = roll100();
  if (hitRoll < f.hit) {
    const crit = roll100() < f.crit;
    const dmg = f.dmg + bonusDmg + (crit ? Math.ceil(f.dmg / 2) : 0);
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.flash = 1;
    events.push({ type: 'hit', from: attacker, to: defender, dmg, crit, flank: f.flank });
    say(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' — critical!' : ''}${f.flank ? ' (flanked!)' : ''}`);
    if (defender.hp <= 0) {
      events.push({ type: 'ko', unit: defender });
      say(`${defender.name} is down!`);
      if (defender.side === 'player') G.deaths += 1; else G.score += defender.boss ? 300 : 100;
    }
  } else {
    const why = f.cover >= 15 ? `the ${f.ground.toLowerCase()} hid them`
      : f.cover > 0 ? 'the cover threw the aim' : 'they slipped aside';
    events.push({ type: 'miss', from: attacker, to: defender, why });
    say(`${attacker.name} misses ${defender.name} — ${why}.`);
  }
  if (canCounter && defender.hp > 0 && f.counter) {
    const back = strike(defender, attacker, 0, false);
    events.push(...back.map((e) => ({ ...e, counter: true })));
  }
  refreshThreat();
  return events;
}

export function skillReady(unit) {
  const skill = CLASSES[unit.cls].skill;
  return !!skill && unit.cd <= 0;
}
export function skillCooldown(unit) {
  const base = CLASSES[unit.cls].skill.cd;
  return Math.max(1, base - (G.boons.includes('tea') ? 1 : 0));
}

// Tiles the selected unit's skill may target right now.
export function computeSkillTiles(unit) {
  const tiles = new Set();
  if (!skillReady(unit)) return tiles;
  if (unit.cls === 'bellblade') {
    for (const t of targetsInRange(unit)) tiles.add(key(t.x, t.y));
  } else if (unit.cls === 'bowcat') {
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= 3 && alive('enemy').some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1)) tiles.add(key(x, y));
    }
  } else if (unit.cls === 'lanterncat') {
    for (const a of alive('player')) {
      if (a.hp < a.maxHp && dist(unit, a) <= 3) tiles.add(key(a.x, a.y));
    }
  } else if (unit.cls === 'shieldcat') {
    tiles.add(key(unit.x, unit.y));
  }
  return tiles;
}

export function useSkill(unit, tx, ty) {
  const events = [];
  unit.cd = skillCooldown(unit);
  if (unit.cls === 'bellblade') {
    const target = unitAt(tx, ty);
    events.push(...strike(unit, target, 4, false));
    if (target.hp > 0) { target.stun = 1; say(`${target.name} is stunned by the bell!`); events.push({ type: 'stun', unit: target }); }
  } else if (unit.cls === 'bowcat') {
    say(`${unit.name} looses Arrow Rain!`);
    for (const foe of alive('enemy')) {
      if (Math.abs(foe.x - tx) + Math.abs(foe.y - ty) <= 1) {
        foe.hp = Math.max(0, foe.hp - 6); foe.flash = 1;
        events.push({ type: 'hit', from: unit, to: foe, dmg: 6, crit: false, rain: true });
        if (foe.hp <= 0) { events.push({ type: 'ko', unit: foe }); say(`${foe.name} is down!`); G.score += 100; }
      }
    }
    events.push({ type: 'rain', x: tx, y: ty });
  } else if (unit.cls === 'lanterncat') {
    const ally = unitAt(tx, ty);
    const healed = Math.min(12, ally.maxHp - ally.hp);
    ally.hp += healed;
    events.push({ type: 'heal', unit: ally, amount: healed });
    say(`${unit.name} mends ${ally.name} for ${healed} HP.`);
  } else if (unit.cls === 'shieldcat') {
    const healed = Math.min(6, unit.maxHp - unit.hp);
    unit.hp += healed; unit.guard = 1;
    for (const a of alive('player')) if (dist(unit, a) === 1) a.guard = 1;
    events.push({ type: 'heal', unit, amount: healed }, { type: 'guard', unit });
    say(`${unit.name} raises the Banner Guard (+3 DEF nearby).`);
  }
  refreshThreat();
  return events;
}

export function checkEnd() {
  if (alive('player').length === 0) { G.screen = 'defeat'; return 'defeat'; }
  const boss = G.units.find((u) => u.boss);
  const cleared = boss ? boss.hp <= 0 : alive('enemy').length === 0;
  if (!cleared) return null;
  const par = CHAPTERS[G.chapter].par;
  G.stars = 1 + (G.turn <= par ? 1 : 0) + (G.deaths === 0 ? 1 : 0);
  G.score += Math.max(0, (par + 3 - G.turn)) * 25 + G.stars * 50;
  G.screen = G.chapter >= CHAPTERS.length - 1 ? 'campaign' : 'victory';
  return 'victory';
}

export function beginPlayerTurn() {
  G.turn += 1; G.phase = 'player'; G.mode = 'idle'; G.selected = null;
  for (const u of alive('player')) {
    u.acted = false; u.moved = false; u.guard = 0;
    if (u.cd > 0) u.cd -= 1;
    if (tileChar(u.x, u.y) === 'S' && u.hp < u.maxHp) {
      const healed = Math.min(5, u.maxHp - u.hp); u.hp += healed;
      say(`The shrine lanterns mend ${u.name} for ${healed} HP.`);
    }
  }
  const chapter = CHAPTERS[G.chapter];
  if (chapter.reinforcements && G.turn === 3) {
    for (const spec of chapter.reinforcements) {
      if (!unitAt(spec.x, spec.y)) G.units.push(makeUnit(spec, 'enemy'));
    }
    G.banner = { text: 'Reinforcements!', sub: 'More foes slip in from the east', t: 0 };
    say('Reinforcements arrive from the east!');
  }
  G.banner = G.banner && G.banner.text === 'Reinforcements!' ? G.banner
    : { text: `Turn ${G.turn}`, sub: 'Your move, little banner', t: 0 };
  refreshThreat();
}

// One foe's whole activation, decided here, animated by main.js.
// Returns { path, events } — path may be empty, events may be a strike.
export function planEnemyTurn(foe) {
  if (foe.stun > 0) {
    foe.stun = 0; foe.acted = true;
    say(`${foe.name} shakes off the bell's ring and loses the turn.`);
    return { path: [], events: [{ type: 'stun', unit: foe }] };
  }
  const { reach, paths } = computeReach(foe);
  const spots = [...reach.keys()].map((k) => k.split(',').map(Number));
  spots.push([foe.x, foe.y]);
  let best = null;
  for (const [sx, sy] of spots) {
    for (const prey of alive('player')) {
      const d = Math.abs(prey.x - sx) + Math.abs(prey.y - sy);
      if (d < foe.minR || d > foe.maxR) continue;
      const f = forecast(foe, prey, sx, sy);
      const expected = (f.dmg * f.hit) / 100 + (f.dmg >= prey.hp ? 30 : 0)
        - (f.counter ? (f.counter.dmg * f.counter.hit) / 160 : 0)
        + terrainAt(sx, sy).def * 1.5 + terrainAt(sx, sy).avoid / 10;
      if (!best || expected > best.score) best = { score: expected, sx, sy, prey };
    }
  }
  foe.acted = true;
  if (best) {
    const path = paths.get(key(best.sx, best.sy)) || [{ x: foe.x, y: foe.y }];
    foe.x = best.sx; foe.y = best.sy;
    return { path, events: null, strikeTarget: best.prey };
  }
  // No shot: advance toward the nearest cat, preferring cover on the way.
  let goal = null;
  for (const [sx, sy] of spots) {
    const nearest = Math.min(...alive('player').map((p) => Math.abs(p.x - sx) + Math.abs(p.y - sy)));
    const score = -nearest * 4 + terrainAt(sx, sy).def * 2 + terrainAt(sx, sy).avoid / 8
      - (G.threat.has(key(sx, sy)) ? 0 : 0);
    if (!goal || score > goal.score) goal = { score, sx, sy };
  }
  const path = goal ? (paths.get(key(goal.sx, goal.sy)) || []) : [];
  if (goal) { foe.x = goal.sx; foe.y = goal.sy; }
  return { path, events: [] };
}

export function turnOrder() {
  return [...alive()].sort((a, b) => (a.side === b.side ? b.spd - a.spd : a.side === 'player' ? -1 : 1));
}
