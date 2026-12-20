// Coordinates increase along the two downward diagonals of the screen.
export const heights = [
  [3, 3, 2, 1, 1, 2, 3, 3],
  [3, 2, 1, 1, 1, 2, 2, 3],
  [2, 1, 1, 0, 0, 1, 1, 2],
  [1, 1, 0, 0, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 1, 1, 1],
  [1, 1, 1, 0, 0, 1, 2, 2],
  [1, 1, 1, 1, 1, 1, 2, 2],
];
export const size = heights.length;
export const stride = 4;
export const start = 6 * size + 2;
export const zombie = size + 5;

const objects = new Map([
  [0, 'tree'], [3, 'tree'], [7, 'tree'], [3 * size, 'tree'],
  [7 * size, 'tree'], [5 * size + 7, 'tree'],
  [size + 1, 'rock'], [2 * size + 4, 'rock'], [2 * size + 6, 'rock'],
  [4 * size + 1, 'rock'], [6 * size + 5, 'rock'],
]);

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
export function routesFrom(origin, limit = stride) {
  const routes = new Map([[origin, []]]);
  const queue = [origin];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const { x, y, height } = tiles[current];
    const path = routes.get(current);
    if (path.length >= limit) continue;
    for (const next of [tileAt(x + 1, y), tileAt(x, y - 1), tileAt(x - 1, y), tileAt(x, y + 1)]) {
      if (!next || next.object || next.id === zombie || routes.has(next.id)) continue;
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
    this.position = start;
    this.facing = 1;
    this.beginTurn();
  }

  beginTurn() {
    this.origin = this.position;
    this.initialFacing = this.facing;
    this.routes = routesFrom(this.position);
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
