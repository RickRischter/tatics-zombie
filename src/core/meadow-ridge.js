import { balance } from './fatigue.js';

// One character per pixel of meadow-ridge-v3.png, zero-based [x,y].
// ^ impassable slope, # obstacle, . grass, R road, E extraction
// H survivor, Z visible walker, A hidden walker
export const layout = [
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^............EEEE......',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^............RRRR......',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^............RRRR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^..#.#.#.....RRRR#....#',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^........#...RRRR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^.#...#......RRRR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^..#.#..#.#.RRRR..#...',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^..###......#RRZR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^.......#...RRRR#...#.',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^.............RRRR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^.....#..#..#..RRRR#.....',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^...#.........##RRRR...#..',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^.^.....#....##...RRRR......',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^......#....#.#.#...RRRR......',
  '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^..^...#....#....#.....RRRR##....',
  '.....^^.......^^^^^^^....^.^^..A....#........A.......#RZRR#.....',
  '.......A...........^.A..#.....##...#....#.#...#...#..RRRRR#.#...',
  '..#..#..#.#..#...#...#.....##...##..#..#A.#.........RRRRRR......',
  '......#....A.#........#..#........A..........##.#..RRRRRR....#..',
  '.#......##..#.#..A.#...#.A.........#.##..#..#.....RRRRRR#.......',
  '..#.#..#.......#.....#........#..#....#..........RRRRRR##.......',
  '....R#....#..#...#...........#................#.RRRRRRR....#..#.',
  'RRHRRRRRRRRRRRRRRRRR#RRRRRRRRRRRRRRRRZRRRRRRRRRRRRRRRR..........',
  'RRRH#RRRRRRRRRZRRRRRRRRRRRRR#RRRRRRRRRRRRRRRRRRRRRZRR...........',
  'RRHR#RRRRRRRRRRR#RRRRRRRRRRZRRRRRRRRRRRRRRRRRRRRRRRR#...........',
  'RRRR.RRRRRRRRRRRRRRRRRRR#RRRRRRRRRRRRRRRRRRRRRRRRR###....#..#...',
  '####..#####RR#####..###..####.##..######..#####.###.............',
  '............#.........#.......#.................................',
  '...................#.............#.............#......#.........',
  '#.........#...Z..........#...#..Z.......#.......Z...............',
  '.......#.......#....................#.#...................#.....',
  '.#..#.............#.....#...#......#.........#...#..............',
];
export const rows = layout.length;
export const width = layout[0].length;
export const idAt = ([x,y]) => y * width + x;
export const pack = [25,23];
export const bonusPack = [54,22];
export const bend = [52,21];
export const ambushRadius = 3;
export const ambushSteps = 2;
export const ambushSpeech = {
  seconds: 2.4,
  lines: [
    "Walkers! They’re coming out of the trees!",
    "Watch our backs! There’s more behind us!",
    "They’re closing in! Stay together!",
    "Where did they come from? Keep moving!",
  ],
};
export const detectionRadius = 8;
export const pace = {
  autoEnd: 0.3,        // Seconds after actions finish
  walk: 4.6,           // Tiles per second in combat
  strike: 0.72,        // Strike duration
  aim: 0.56,           // Delay before an enemy attack
  afterMove: 0.14,     // Delay after enemy movement
  idle: 0.36,
  zoom: 2,             // Index from 0 to 3
};
export const walker = { hp: balance.zombie.hp };

function markers(symbol) {
  const points = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    if (layout[y][x] === symbol) points.push([x,y]);
  }
  return points;
}

const starts = markers('H');
export const party = ['Finn','Raul','Lia'].map((name,i) => ({
  name, hp: balance.survivor.hp, at: starts[i],
}));
const alongRoute = ([x,y], [u,v]) => x - u || v - y;
export const ahead = markers('Z').sort(alongRoute);
// The second walker in each trio is the trigger.
const hidden = markers('A').sort(alongRoute);
export const ambush = [0,3,6].map(i => hidden.slice(i,i+3));

export function terrain(x,y) {
  const mark = layout[y][x];
  const seed = (x*37 + y*71 + x*y*13) % 97;
  if (mark === '^') return { object: 'ridge', height: 11 + Math.floor((15-y)/6 + .55*Math.sin(x*.45) + .3*Math.cos(y*.85)) };
  const dirt = 'REH'.includes(mark) || (mark === 'Z' && y <= 25);
  const tall = !dirt && y < 22 && x < 54 && x+y < 70;
  let object;
  if (mark === '#') {
    const fence = y === 26 || (x === 58 && y <= 16) ||
      (x >= 50 && x <= 56 && x+y >= 75 && x+y <= 76);
    if (fence) object = 'fence';
    else if (x === 4 && (y === 23 || y === 24)) object = 'rock';
    else if (tall) object = seed < 54 ? 'tree' : seed < 85 ? 'rock' : 'sparse';
    else object = seed < 34 ? 'sparse' : seed < 62 ? 'rock' : seed < 83 ? 'mound' : 'tree';
  }
  let height = 2;
  if (tall) {
    const inland = Math.min(21-y, 53-x, 69-x-y);
    const edge = Math.sin(x*.66 + y*.42);
    height = 6 + Math.min(3, Math.floor(inland/3)) + (edge > .88 ? 1 : edge < -.88 ? -1 : 0);
  } else if (!dirt && (y > 25 || x > 57 || x+y >= 75)) {
    height = Math.max(0, 2 - Math.floor(Math.max(y-25,x-57,x+y-75)/2));
  }
  return { dirt, tall, object, height, exit: mark === 'E' };
}

// Durations in seconds. Each camera stop is [destination, travel, hold].
export const intro = {
  enter: 1.8, speech: 4.2,
  lines: [
    [0, "It’s getting dark. The woods are a shortcut to camp, but those rocks and trees could hide an ambush."],
    [1, "I should’ve slept more last night. Let’s take the road. We can handle a few walkers."],
    [2, "Look across the pasture. Few walkers, plenty of open ground. We’d see them coming."],
  ],
  tour: [[pack,1.6,1], [bend,1.6,.75], [[55,0],1.4,1.1], [starts[1],2.2,.3]],
};
