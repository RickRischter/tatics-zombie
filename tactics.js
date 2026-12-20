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
export const zombie = 4 * size + 11;

export const squad = [
  { name: 'Finn', position: start, hp: 100, facing: 1 },
  { name: 'Ivy', position: 12 * size + 7, hp: 100, facing: 1 },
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

// Breadth-first search gives a shortest legal route to each destination.
// Routes exclude their starting tile, so route.length is also the movement cost.
export function routesFrom(origin, limit = stride, occupied = null) {
  const routes = new Map([[origin, []]]);
  const queue = [origin];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const { x, y, height } = tiles[current];
    const path = routes.get(current);
    if (path.length >= limit) continue;
    for (const next of [tileAt(x + 1, y), tileAt(x, y - 1), tileAt(x - 1, y), tileAt(x, y + 1)]) {
      if (!next || next.object || next.id === zombie || next.id === occupied || routes.has(next.id)) continue;
      if (Math.abs(next.height - height) > 1) continue;
      routes.set(next.id, [...path, next.id]);
      queue.push(next.id);
    }
  }
  routes.delete(origin);
  return routes;
}

export class Battle {
  constructor() {
    this.turn = 1;
    this.units = squad.map(unit => ({ ...unit }));
    this.beginTurn();
  }

  get active() { return this.units[(this.turn - 1) % 2]; }
  get teammate() { return this.units[this.turn % 2]; }
  get position() { return this.active.position; }
  set position(value) { this.active.position = value; }
  get facing() { return this.active.facing; }
  set facing(value) { this.active.facing = value; }

  beginTurn() {
    this.origin = this.position;
    this.initialFacing = this.facing;
    this.routes = routesFrom(this.position, stride, this.teammate.position);
    this.target = null;
    this.moved = false;
  }

  select(id) {
    this.target = !this.moved && this.routes.has(id) ? id : null;
  }

  get path() {
    return this.routes.get(this.target);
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

  undo() {
    this.position = this.origin;
    this.facing = this.initialFacing;
    this.beginTurn();
  }

  endTurn() {
    // The training zombie skips its turn.
    this.turn++;
    this.beginTurn();
  }
}
