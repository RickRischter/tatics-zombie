import { width, rows, elevations, road, pack, bonusPack, exitX, obstacles, party, ambush, ahead,
  walker, detectionRadius, idAt } from './meadow-ridge.js';

export { width as size, rows };
export const stride = party[0].speed;
export const start = idAt(party[0].at);
export const packId = idAt(pack);
export const bonusPackId = idAt(bonusPack);
const deployment = [...ambush.map(z => z.at), ...ahead].map(idAt);
export const initialZombieCount = deployment.length;
export const safeRadius = 4;
const zombieNames = ['Ana', 'Bob', 'Carl', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana',
  'Ian', 'Jade', 'Kai', 'Lena', 'Max', 'Nora', 'Otis', 'Pia', 'Quinn', 'Rex',
  'Sara', 'Theo', 'Uma', 'Vera', 'Wes', 'Xena', 'Yuri', 'Zoe'];
export const survivors = party.map(({at, ...stats}) => ({ ...stats, position: idAt(at), facing: 1 }));

const objects = new Map();
for (const [type, points] of Object.entries(obstacles)) {
  for (const point of points) objects.set(idAt(point), type);
}
export const tiles = Array.from({ length: width * rows }, (_, id) => {
  const x = id % width, y = Math.floor(id / width);
  const dirt = y >= road[0] && y <= road[1];
  return { id, x, y, height: elevations[y], object: objects.get(id), dirt,
    tall: y < road[0], exit: dirt && x === exitX };
});

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= width || y >= rows) return undefined;
  return tiles[y * width + x];
}

// A legal approach square is also a legal melee square.
export function inReach(from, to) {
  const a = tiles[from], b = tiles[to];
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

// Breadth-first search gives a shortest legal route to each destination.
// Routes exclude their starting tile, so route.length is also the movement cost.
export function routesFrom(origin, limit = stride, occupied = new Set()) {
  const routes = new Map([[origin, []]]);
  const queue = [origin];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const { x, y } = tiles[current];
    const path = routes.get(current);
    if (path.length >= limit) continue;
    for (const next of [tileAt(x + 1, y), tileAt(x, y - 1), tileAt(x - 1, y), tileAt(x, y + 1)]) {
      if (!next || next.object || occupied.has(next.id) || routes.has(next.id)) continue;
      routes.set(next.id, [...path, next.id]);
      queue.push(next.id);
    }
  }
  routes.delete(origin);
  return routes;
}

// Extra enemies requested on the briefing screen use random empty tiles.
const reserved = new Set([...deployment, packId]);
for (const {at: [x,y], fromY} of ambush) {
  for (let i = Math.min(y,fromY); i <= Math.max(y,fromY); i++) reserved.add(idAt([x,i]));
}
const spawnTiles = tiles.filter(tile => !reserved.has(tile.id) && !tile.exit && !tile.object && survivors.every(unit => {
  const origin = tiles[unit.position];
  return (tile.x - origin.x) ** 2 + (tile.y - origin.y) ** 2 > safeRadius ** 2;
}));
export const maxZombieCount = deployment.length + spawnTiles.length;

export function clampZombieCount(count) {
  return Math.max(1, Math.min(maxZombieCount,
    Number.isFinite(count) ? Math.trunc(count) : initialZombieCount));
}

export function createSquad(count = initialZombieCount, random = Math.random) {
  // Preserve the old maximum for saves, using the optional pack tile only at capacity.
  const available = spawnTiles.filter(tile => tile.id !== bonusPackId);
  if (clampZombieCount(count) === maxZombieCount) available.push(tiles[bonusPackId]);
  const zombies = [];
  for (let i = 0; i < clampZombieCount(count); i++) {
    const position = deployment[i] ?? available.splice(Math.floor(random() * available.length), 1)[0].id;
    zombies.push({
      name: 'Zombie ' + (zombieNames[i] ?? String(i + 1)),
      position, enemy: true, facing: -1, ...walker,
    });
  }
  return [...survivors, ...zombies].map(unit => ({ enemy: false, ...unit, maxHp: unit.hp }));
}

export class Battle {
  constructor(count = initialZombieCount, random = Math.random) {
    this.turn = 1;
    this.hasPack = false;
    this.hasBonusPack = false;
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
    const alive = this.living.filter(u => !u.enemy);
    if (!alive.length) return 'Defeat';
    if (this.hasPack && alive.every(u => tiles[u.position].exit)) return 'Victory';
    return null;
  }
  get position() { return this.active.position; }
  set position(value) { this.active.position = value; }
  get facing() { return this.active.facing; }
  set facing(value) { this.active.facing = value; }

  beginTurn() {
    this.plannedEnemy = null;
    this.origin = this.position;
    this.hadPack = this.hasPack;
    this.hadBonusPack = this.hasBonusPack;
    this.initialFacing = this.facing;
    this.target = null;
    this.moved = false;
    this.attacked = false;
    this.updateRoutes();
  }

  updateRoutes() {
    if (this.active.enemy && !this.prey) { this.routes = new Map(); return; }
    const blocked = new Set(this.living.filter(u => u.enemy !== this.active.enemy).map(u => u.position));
    this.routes = routesFrom(this.position, this.active.enemy ? tiles.length : this.active.speed, blocked);
    // Allies are legal intermediate steps, never destinations.
    for (const unit of this.living) this.routes.delete(unit.position);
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

  planStrike(enemy) {
    if (!enemy?.enemy || !enemy.hp || this.active.enemy || this.attacked || this.moved ||
        this.outcome || inReach(this.position, enemy.position)) return false;
    // Routes are ordered by increasing distance and exclude occupied endpoints.
    for (const id of this.routes.keys()) {
      if (!inReach(id, enemy.position)) continue;
      this.select(id);
      this.plannedEnemy = enemy;
      return true;
    }
    return false;
  }

  select(id) {
    this.plannedEnemy = null;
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
    if (!this.active.enemy) {
      if (path.includes(packId)) this.hasPack = true;
      if (path.includes(bonusPackId)) this.hasBonusPack = true;
    }
    this.position = this.target;
    const last = tiles[this.position], previous = tiles[steps.at(-2)];
    this.facing = Math.sign(last.x - previous.x - last.y + previous.y);
    this.target = null;
    this.plannedEnemy = null;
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
    this.hasPack = this.hadPack;
    this.hasBonusPack = this.hadBonusPack;
    this.facing = this.initialFacing;
    this.beginTurn();
  }

  get prey() {
    const origin = tiles[this.position];
    let closest, best = detectionRadius ** 2;
    for (const unit of this.living) {
      if (unit.enemy) continue;
      const point = tiles[unit.position];
      const distance = (origin.x - point.x) ** 2 + (origin.y - point.y) ** 2;
      if (distance <= best && (!closest || distance < best)) {
        closest = unit;
        best = distance;
      }
    }
    return closest;
  }

  pursue() {
    if (!this.active.enemy || this.moved || this.attacked) return;
    const prey = this.prey;
    if (!prey || inReach(this.position, prey.position)) return;
    for (const [id, path] of this.routes) {
      if (!inReach(id, prey.position)) continue;
      for (let i = Math.min(path.length, this.active.speed) - 1; i >= 0; i--) {
        if (!this.routes.has(path[i])) continue;
        this.select(path[i]);
        return this.move();
      }
    }
  }

  endTurn() {
    if (this.outcome) return;
    this.active = this.upcoming(1);
    this.turn++;
    this.beginTurn();
  }
}
