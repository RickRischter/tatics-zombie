// Coordinates increase along the two downward diagonals of the screen.
const ridges = [
  [3, 3, 2, 1, 1, 2, 3, 3],
  [3, 2, 1, 1, 1, 2, 2, 3],
  [2, 1, 1, 0, 0, 1, 1, 2],
  [1, 1, 0, 0, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 1, 1, 1],
  [1, 1, 1, 0, 0, 1, 2, 2],
  [1, 1, 1, 1, 1, 1, 2, 2],
];
export const size = 16;
export const heights = Array.from({ length: size }, (_, y) =>
  Array.from({ length: size }, (_, x) => ridges[y >> 1][x >> 1]));
export const stride = 4;
export const start = 11 * size + 4;
export const initialZombieCount = 5;
export const safeRadius = 4;
const zombieNames = ['Ana', 'Bob', 'Carl', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana',
  'Ian', 'Jade', 'Kai', 'Lena', 'Max', 'Nora', 'Otis', 'Pia', 'Quinn', 'Rex',
  'Sara', 'Theo', 'Uma', 'Vera', 'Wes', 'Xena', 'Yuri', 'Zoe'];
export const survivors = [
  { name: 'Finn', speed: 4, position: start, hp: 100, power: 20, facing: 1 },
  { name: 'Ivy', speed: 5, position: 12 * size + 7, hp: 100, power: 20, facing: 1 },
];

const objects = new Map();
function place(type, points) {
  for (const [x,y] of points) objects.set(y * size + x, type);
}
place('tree', [[0,0],[3,0],[1,2],[0,6],[2,5],[6,1],[11,0],[14,1],[15,3],
  [1,10],[0,14],[3,15],[8,5],[14,9],[12,13],[15,12],[10,15],[5,6]]);
place('rock', [[4,2],[2,3],[9,2],[13,5],[4,8],[2,12],[6,10],[10,7],[11,10],
  [8,14],[14,14],[15,7],[7,4],[5,14],[1,8],[9,11]]);

export const tiles = heights.flatMap((row, y) => row.map((height, x) => {
  const id = y * size + x;
  return { id, x, y, height, object: objects.get(id) };
}));

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= size || y >= size) return undefined;
  return tiles[y * size + x];
}

// A legal approach square is also a legal melee square.
export function inReach(from, to) {
  const a = tiles[from], b = tiles[to];
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 && Math.abs(a.height - b.height) <= 1;
}

// Breadth-first search gives a shortest legal route to each destination.
// Routes exclude their starting tile, so route.length is also the movement cost.
export function routesFrom(origin, limit = stride, occupied = new Set()) {
  const routes = new Map([[origin, []]]);
  const queue = [origin];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const { x, y, height } = tiles[current];
    const path = routes.get(current);
    if (path.length >= limit) continue;
    for (const next of [tileAt(x + 1, y), tileAt(x, y - 1), tileAt(x - 1, y), tileAt(x, y + 1)]) {
      if (!next || next.object || occupied.has(next.id) || routes.has(next.id)) continue;
      if (Math.abs(next.height - height) > 1) continue;
      routes.set(next.id, [...path, next.id]);
      queue.push(next.id);
    }
  }
  routes.delete(origin);
  return routes;
}

// Sample distinct, unobstructed tiles outside both Euclidean safe disks.
const spawnTiles = tiles.filter(tile => !tile.object && survivors.every(unit => {
  const origin = tiles[unit.position];
  return (tile.x - origin.x) ** 2 + (tile.y - origin.y) ** 2 > safeRadius ** 2;
}));
export const maxZombieCount = spawnTiles.length;

export function clampZombieCount(count) {
  return Math.max(1, Math.min(maxZombieCount,
    Number.isFinite(count) ? Math.trunc(count) : initialZombieCount));
}

export function createSquad(count = initialZombieCount, random = Math.random) {
  const available = [...spawnTiles];
  const zombies = [];
  for (let i = 0; i < clampZombieCount(count); i++) {
    const index = i + Math.floor(random() * (available.length - i));
    [available[i], available[index]] = [available[index], available[i]];
    zombies.push({
      name: 'Zombie ' + (zombieNames[i] ?? String(i + 1)),
      position: available[i].id, enemy: true, speed: 2, facing: -1, hp: 40, power: 10,
    });
  }
  return [...survivors, ...zombies].map(unit => ({ enemy: false, ...unit, maxHp: unit.hp }));
}

export class Battle {
  constructor(count = initialZombieCount, random = Math.random) {
    this.turn = 1;
    this.units = createSquad(count, random);
    this.zombieCount = this.units.length - survivors.length;
    this.active = this.units[0];
    this.beginTurn();
  }

  // Keep unit identities stable even when someone earlier in the order dies.
  get living() { return this.units.filter(unit => unit.hp > 0); }
  upcoming(offset) {
    const order = this.living;
    return order[(order.indexOf(this.active) + offset) % order.length];
  }
  get outcome() {
    if (!this.units.some(u => u.enemy && u.hp > 0)) return 'Victory';
    if (!this.units.some(u => !u.enemy && u.hp > 0)) return 'Defeat';
    return null;
  }
  get position() { return this.active.position; }
  set position(value) { this.active.position = value; }
  get facing() { return this.active.facing; }
  set facing(value) { this.active.facing = value; }

  beginTurn() {
    this.origin = this.position;
    this.initialFacing = this.facing;
    this.target = null;
    this.moved = false;
    this.attacked = false;
    this.updateRoutes();
  }

  updateRoutes() {
    const blocked = new Set(this.living.map(unit => unit.position));
    this.routes = routesFrom(this.position, this.active.enemy ? tiles.length : this.active.speed, blocked);
  }

  get targets() {
    if (this.attacked) return [];
    const targets = this.living.filter(u => u.enemy !== this.active.enemy && inReach(this.position, u.position));
    // Cycle left to right on screen. Zombies break ties in turn order.
    if (this.active.enemy) return targets;
    return targets.sort((a, b) => {
      const p = tiles[a.position], q = tiles[b.position];
      return (p.x - p.y) - (q.x - q.y) || p.y - q.y;
    });
  }

  select(id) {
    const move = !this.moved && this.routes.has(id);
    const attack = this.targets.some(u => u.position === id);
    this.target = !this.outcome && (move || attack) ? id : null;
  }

  get path() {
    if (!this.moved) return this.routes.get(this.target);
  }

  get forecast() {
    if (this.target === null) return null;
    const target = this.targets.find(u => u.position === this.target);
    if (!target) return null;
    const damage = Math.min(this.active.power, target.hp);
    return { target, damage, before: target.hp, after: target.hp - damage };
  }

  cycleTarget(direction) {
    const choices = this.targets;
    if (!choices.length) return;
    const current = choices.findIndex(u => u.position === this.target);
    const index = current < 0 ? (direction < 0 ? choices.length - 1 : 0) :
      (current + direction + choices.length) % choices.length;
    this.select(choices[index].position);
  }

  strike() {
    const hit = this.forecast;
    if (!hit) return;
    const from = tiles[this.position], to = tiles[hit.target.position];
    this.facing = Math.sign(to.x - from.x - to.y + from.y);
    hit.target.hp = hit.after;
    this.attacked = true;
    this.target = null;
    // A lethal opening strike can free a new route on the same turn.
    if (!hit.after && !this.moved) this.updateRoutes();
    return hit;
  }

  move() {
    const path = this.path;
    if (!path || this.moved) return;
    const steps = [this.position, ...path];
    this.position = this.target;
    const last = tiles[this.position], previous = tiles[steps.at(-2)];
    this.facing = Math.sign(last.x - previous.x - last.y + previous.y);
    this.target = null;
    this.moved = true;
    return steps;
  }

  // An unused action only keeps the turn open if it is currently legal.
  get actionsComplete() {
    return (this.moved || this.routes.size === 0) && this.targets.length === 0;
  }

  get canUndo() { return this.moved && !this.attacked; }

  undo() {
    if (!this.canUndo) return;
    this.position = this.origin;
    this.facing = this.initialFacing;
    this.beginTurn();
  }

  pursue() {
    if (!this.active.enemy || this.moved || this.attacked) return;
    const humans = this.living.filter(u => !u.enemy);
    const adjacent = id => humans.some(h => inReach(id, h.position));
    if (adjacent(this.position)) return;
    // Breadth-first insertion order finds the closest reachable approach square.
    for (const [id, path] of this.routes) {
      if (!adjacent(id)) continue;
      this.select(path[Math.min(path.length, this.active.speed) - 1]);
      return this.move();
    }
  }

  endTurn() {
    if (this.outcome) return;
    this.active = this.upcoming(1);
    this.turn++;
    this.beginTurn();
  }
}
