// Bamboo Banner — deterministic screenshot scenes (?shot=cover|forecast|skill|boss).
// Each scene stages a real mid-battle state through the same rules functions
// a player uses, so screenshots are honest renders of the game itself.

import { BOONS } from './config.js';
import { G, byId, computeReach, computeSkillTiles, forecast, key, reseed, startCampaign, startChapter } from './world.js';
import { burst, floater, ring, tileCenter } from './render.js';

function place(id, x, y, hp = null) {
  const u = byId(id); if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== null) u.hp = hp;
  return u;
}
function select(unit) {
  G.selected = unit;
  const { reach, paths } = computeReach(unit);
  G.reach = reach; G.paths = paths; G.mode = 'idle';
  G.cursor = { x: unit.x, y: unit.y };
}

export function applyShot(name, seed) {
  reseed(seed || 7);
  if (name === 'cover') {
    startCampaign();
    // Mid-advance at the ford: Hei selected, move range and strike marks up.
    place('hei', 3, 3); place('pang', 3, 4); place('miao', 2, 2); place('ling', 2, 4);
    place('crow-pip', 6, 2, 14); place('crow-tam', 7, 4); place('fox-yuna', 8, 1);
    place('boar-goro', 7, 3, 30); place('snake-sibil', 9, 5);
    G.turn = 2; G.banner = null; G.danger = false;
    select(byId('hei'));
    G.hover = { x: 5, y: 3 };
    G.hoverPath = G.paths.get(key(5, 3)) || null;
    const c = tileCenter(6, 2);
    floater(c.x, c.y - 52, '-5', '#ffe27a', 30);
    G.log = ['Hei hits Crow Pip for 5 — the ford is ours to take.', 'Blue tiles: move · red corners: strike'];
    return true;
  }
  if (name === 'forecast') {
    startCampaign();
    place('hei', 5, 3); place('pang', 7, 3); place('miao', 3, 1); place('ling', 3, 4);
    place('boar-goro', 6, 3, 24); place('crow-pip', 6, 1, 12); place('fox-yuna', 8, 1);
    place('crow-tam', 7, 5); place('snake-sibil', 9, 4);
    G.turn = 3; G.banner = null; G.danger = true;
    const hei = byId('hei');
    select(hei);
    G.mode = 'attack';
    G.attackTiles = new Set([key(6, 3)]);
    G.forecastTarget = byId('boar-goro');
    G.forecast = forecast(hei, G.forecastTarget);
    G.hover = { x: 6, y: 3 };
    const c = tileCenter(6, 3);
    ring(c.x, c.y + 28, '#ff8a8a');
    G.log = ['Pang stands behind Goro — Hei has the flank!', 'Danger zone on: red wash = foe reach'];
    return true;
  }
  if (name === 'skill') {
    startCampaign();
    G.boons = ['bells'];
    startChapter(1);
    place('hei', 4, 3); place('miao', 3, 2); place('pang', 4, 4, 22); place('ling', 3, 4);
    place('wolf-captain-rook', 7, 3, 21); place('boar-goro', 6, 2, 30);
    place('crow-pip', 6, 5); place('fox-yuna', 8, 1); place('snake-sibil', 9, 5); place('crow-tam', 6, 0);
    G.turn = 4; G.banner = null;
    const miao = byId('miao');
    select(miao);
    G.mode = 'skill';
    G.skillTiles = computeSkillTiles(miao);
    G.hover = { x: 5, y: 2 };
    const c = tileCenter(6, 2);
    burst(c.x, c.y - 30, '#ffe27a', 10, 90);
    floater(c.x, c.y - 64, 'Arrow Rain!', '#e3ccff', 28);
    G.log = ['Miao readies Arrow Rain over the shrine path.', 'Purple tiles: where the rain can fall'];
    return true;
  }
  if (name === 'boss') {
    startCampaign();
    G.boons = ['claws', 'hearts'];
    startChapter(2);
    place('hei', 7, 3); place('pang', 9, 3); place('miao', 5, 2); place('ling', 5, 4);
    place('tiger-warlord', 8, 3, 31); place('wolf-captain-rook', 7, 2, 18);
    place('snake-sibil', 9, 1); place('fox-yuna', 9, 5); place('boar-goro', 7, 5, 26); place('crow-vex', 6, 6);
    G.turn = 5; G.banner = null; G.danger = false;
    const hei = byId('hei');
    select(hei);
    G.hover = { x: 8, y: 3 };
    G.forecastTarget = byId('tiger-warlord');
    G.forecast = forecast(hei, G.forecastTarget);
    const c = tileCenter(8, 3);
    burst(c.x, c.y - 20, '#f7c948', 16, 150);
    floater(c.x, c.y - 66, 'BOSS', '#ff9d9d', 30);
    G.log = ['The Tiger Warlord keeps the bell. Flank him!', 'Objective: defeat the boss'];
    return true;
  }
  if (name === 'boon') {
    startCampaign();
    G.screen = 'boon';
    G.boonChoices = [BOONS[1], BOONS[3], BOONS[2]];
    G.banner = null;
    return true;
  }
  return false;
}
