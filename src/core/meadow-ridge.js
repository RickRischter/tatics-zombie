// Zero-based [x, y]. X increases toward camp.
// Y increases downhill. Each height level is 10 pixels.
export const width = 32;
export const elevations = [8,8,7,7,6,6, 2,2,2,2, 2,1,1,1,0,0];
export const rows = elevations.length;
export const road = [6, 9]; // First and last road rows
export const pack = [8, 8];
export const bonusPack = [15, 12]; // Optional, beyond the fence in the pasture
export const exitX = 31;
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
export const walker = { speed: 2, hp: 40, power: 10 };
export const party = [
  { name: 'Finn', speed: 4, hp: 100, power: 20, at: [4,7] },
  { name: 'Ivy',  speed: 5, hp: 100, power: 20, at: [4,8] },
];

// Flankers arrive first. Keep their entry columns clear.
export const ambush = [
  { fromY: 0, at: [5,5] },
  { fromY: 15, at: [6,10] },
];
export const ahead = [[10,5],[12,11],[16,8],[20,6],[24,9],[28,7]];
export const obstacles = {
  tree: [[1,3],[8,1],[14,3],[19,0],[23,3],[28,1],[30,4],
    [0,13],[4,15],[10,13],[15,14],[19,12],[24,15],[29,13]],
  sparse: [[0,5],[3,1],[7,4],[12,2],[16,5],[18,3],[22,1],[26,4],[31,2],
    [2,11],[8,12],[13,15],[16,11],[21,14],[26,12],[31,14]],
  rock: [[2,4],[6,2],[13,5],[17,1],[21,4],[25,2],[29,5],
    [1,15],[11,12],[14,13],[25,13],[30,11]],
  mound: [[9,3],[7,14],[18,15],[22,11],[28,15]],
  fence: [0,1,2,3, 7,8,9,10, 13,14,15,16,17, 20,21,22, 25,26,27,28, 30,31]
    .map(x => [x,10]),
};

// Seconds per beat. Dialogue advances automatically or on tap.
export const intro = {
  firstStop: 2, enter: 2.1, advance: 1.5, rush: 2.2, speech: 3.8,
  lines: [
    [0, "It’s getting dark. We need to get these supplies back to camp."],
    [1, "There’s a pack in the middle of the road. Let’s see if there’s anything useful inside."],
    [1, "Finn! Walkers on both sides of the road!"],
    [0, "Grab that pack before they cut us off. Then head for camp!"],
  ],
};
export const idAt = ([x,y]) => y * width + x;
