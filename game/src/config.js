// Bamboo Banner — static data: board geometry, terrain, classes, chapters, boons.
// Everything the rules and the painter agree on lives here, nowhere else.

export const COLS = 10;
export const ROWS = 7;
export const TILE = 78;
export const BOARD_X = 28;
export const BOARD_Y = 138;
export const PANEL_X = 832;
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0, atk: 0, hit: 0, blurb: 'Open grass. No cover.' },
  B: { name: 'Bamboo grove', cost: 2, def: 2, avoid: 15, atk: 0, hit: 0, blurb: '+2 DEF, +15 avoid. Costs 2 to enter.' },
  H: { name: 'Stone hill', cost: 2, def: 1, avoid: 5, atk: 1, hit: 10, blurb: '+1 ATK, +10 hit, +1 DEF. Costs 2.' },
  R: { name: 'River', cost: 99, def: 0, avoid: 0, atk: 0, hit: 0, blurb: 'Too deep to cross. Use a bridge.' },
  '=': { name: 'Bridge', cost: 1, def: 0, avoid: 0, atk: 0, hit: 0, blurb: 'Planks over the river. No cover.' },
  S: { name: 'Lantern shrine', cost: 1, def: 1, avoid: 10, atk: 0, hit: 0, blurb: 'Heals 5 HP at your turn start. +1 DEF.' },
  X: { name: 'Old rock', cost: 99, def: 0, avoid: 0, atk: 0, hit: 0, blurb: 'Solid stone. Blocks movement.' },
  F: { name: 'Flower field', cost: 1, def: 0, avoid: 10, atk: 0, hit: 5, blurb: '+10 avoid, +5 hit among the blooms.' },
};

// kind drives the silhouette the painter draws; role drives the AI's habits.
export const CLASSES = {
  bellblade: { label: 'Bellblade', kind: 'cat', hp: 30, atk: 11, def: 3, spd: 8, move: 4, minR: 1, maxR: 1, crit: 12,
    skill: { name: 'Bell Chime', cd: 3, blurb: 'Strike an adjacent foe for +4 damage and stun it for a turn.' } },
  bowcat: { label: 'Bamboo Archer', kind: 'cat', hp: 22, atk: 10, def: 1, spd: 9, move: 4, minR: 2, maxR: 3, crit: 15,
    skill: { name: 'Arrow Rain', cd: 3, blurb: 'Rain arrows on a tile up to 3 away: 6 damage to foes in a plus.' } },
  shieldcat: { label: 'Shieldbearer', kind: 'cat', hp: 40, atk: 9, def: 6, spd: 4, move: 3, minR: 1, maxR: 1, crit: 5,
    skill: { name: 'Banner Guard', cd: 3, blurb: 'Heal 6 and give adjacent allies +3 DEF until your next turn.' } },
  lanterncat: { label: 'Lantern Adept', kind: 'cat', hp: 23, atk: 10, def: 2, spd: 7, move: 4, minR: 1, maxR: 2, crit: 8,
    skill: { name: 'Kindle Mend', cd: 2, blurb: 'Restore 12 HP to an ally up to 3 tiles away.' } },
  crow: { label: 'Crow Rogue', kind: 'crow', hp: 18, atk: 8, def: 1, spd: 10, move: 5, minR: 1, maxR: 1, crit: 18 },
  fox: { label: 'Fox Archer', kind: 'fox', hp: 19, atk: 8, def: 1, spd: 8, move: 4, minR: 2, maxR: 3, crit: 12 },
  boar: { label: 'Boar Brute', kind: 'boar', hp: 34, atk: 10, def: 4, spd: 3, move: 3, minR: 1, maxR: 1, crit: 5 },
  snake: { label: 'Snake Hexer', kind: 'snake', hp: 19, atk: 9, def: 1, spd: 7, move: 4, minR: 1, maxR: 2, crit: 10 },
  wolf: { label: 'Wolf Captain', kind: 'wolf', hp: 28, atk: 10, def: 4, spd: 8, move: 4, minR: 1, maxR: 1, crit: 10 },
  tiger: { label: 'Tiger Warlord', kind: 'tiger', hp: 44, atk: 12, def: 5, spd: 7, move: 4, minR: 1, maxR: 1, crit: 12 },
};

export const SQUAD = [
  { id: 'hei', name: 'Hei', cls: 'bellblade', coat: '#23232e', trim: '#e5484d', x: 1, y: 3 },
  { id: 'miao', name: 'Miao', cls: 'bowcat', coat: '#e8e2d4', trim: '#3e7d4e', x: 0, y: 2 },
  { id: 'pang', name: 'Pang', cls: 'shieldcat', coat: '#c98a4b', trim: '#31517d', x: 1, y: 4 },
  { id: 'ling', name: 'Ling', cls: 'lanterncat', coat: '#8d7fc4', trim: '#f2b544', x: 0, y: 4 },
];

export const CHAPTERS = [
  {
    title: 'Chapter 1 · Bamboo Ford',
    objective: 'Rout every foe',
    intro: 'Crows have stolen the village bell. Cross the ford and take it back.',
    sky: ['#bfe3f2', '#eaf6e9'],
    map: [
      '..B...B...',
      '.B..R...B.',
      '....R.F...',
      '..H.==..H.',
      '....R.....',
      '.F..R..B..',
      '..B.R...B.',
    ],
    foes: [
      { cls: 'crow', name: 'Crow Pip', x: 6, y: 2 },
      { cls: 'crow', name: 'Crow Tam', x: 7, y: 4 },
      { cls: 'fox', name: 'Fox Yuna', x: 8, y: 1 },
      { cls: 'boar', name: 'Boar Goro', x: 8, y: 3 },
      { cls: 'snake', name: 'Snake Sibil', x: 9, y: 5 },
    ],
    par: 6,
  },
  {
    title: 'Chapter 2 · Lantern Shrine',
    objective: 'Rout every foe — reinforcements at turn 3',
    intro: 'Hold the shrine path at dusk. The lanterns heal whoever stands by them.',
    sky: ['#f6c98b', '#f9e8c9'],
    map: [
      '.B..X...B.',
      '...B...F..',
      '.H...B....',
      '..B.S...H.',
      '....B..B..',
      '.F...X....',
      '..B...B.F.',
    ],
    foes: [
      { cls: 'wolf', name: 'Wolf Captain Rook', x: 8, y: 3 },
      { cls: 'fox', name: 'Fox Yuna', x: 9, y: 1 },
      { cls: 'crow', name: 'Crow Pip', x: 7, y: 5 },
      { cls: 'boar', name: 'Boar Goro', x: 7, y: 2 },
      { cls: 'snake', name: 'Snake Sibil', x: 9, y: 5 },
      { cls: 'crow', name: 'Crow Tam', x: 6, y: 0 },
    ],
    reinforcements: [
      { cls: 'crow', name: 'Crow Vex', x: 9, y: 0 },
      { cls: 'fox', name: 'Fox Mio', x: 9, y: 6 },
    ],
    par: 8,
  },
  {
    title: 'Chapter 3 · Moonlit Banner',
    objective: 'Defeat the Tiger Warlord',
    intro: 'The warlord keeps the bell atop the hill. Flank him, stun him, end it.',
    sky: ['#2c3a63', '#7d86b8'],
    map: [
      '..B.RR..B.',
      '.F..R...H.',
      '....==.B..',
      '.H..R..H..',
      '..B.R...B.',
      '....==..F.',
      '.B..RR..B.',
    ],
    foes: [
      { cls: 'tiger', name: 'Tiger Warlord', x: 8, y: 3, boss: true },
      { cls: 'wolf', name: 'Wolf Captain Rook', x: 7, y: 2 },
      { cls: 'snake', name: 'Snake Sibil', x: 9, y: 1 },
      { cls: 'fox', name: 'Fox Yuna', x: 9, y: 5 },
      { cls: 'boar', name: 'Boar Goro', x: 7, y: 4 },
      { cls: 'crow', name: 'Crow Vex', x: 6, y: 6 },
    ],
    par: 9,
  },
];

export const BOONS = [
  { id: 'hearts', name: 'Warm Buns', icon: 'bun', blurb: 'Every cat +6 max HP and fully healed.' },
  { id: 'claws', name: 'Sharpened Claws', icon: 'claw', blurb: 'Every cat +2 ATK for the rest of the campaign.' },
  { id: 'boots', name: 'River Boots', icon: 'boot', blurb: 'Every cat +1 MOV. Bamboo and hills still cost 2.' },
  { id: 'bells', name: 'Lucky Bells', icon: 'bell', blurb: 'Every cat +12 crit and +8 hit.' },
  { id: 'coats', name: 'Quilted Coats', icon: 'coat', blurb: 'Every cat +2 DEF for the rest of the campaign.' },
  { id: 'tea', name: 'Second Wind Tea', icon: 'tea', blurb: 'Skills cool down 1 turn faster (minimum 1).' },
];
