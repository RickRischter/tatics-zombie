import { balance, freshReserve, addDailyFatigue, maxActions, recover, restGain,
  movementOptions, canPay, reaction } from './fatigue.js';
import { width, rows, terrain, pack, bonusPack, ambushRadius, ambushSteps, party, ambush, ahead,
  walker, detectionRadius, idAt } from './meadow-ridge.js';

export { width as size, rows };
export const stride = balance.survivor.maxSteps;
export const start = idAt(party[0].at);
export const packId = idAt(pack);
export const bonusPackId = idAt(bonusPack);
const deployment = ahead.map(idAt);
export const initialZombieCount = deployment.length;
export const safeRadius = 4;
const zombieNames = ['Ana', 'Bob', 'Carl', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana',
  'Ian', 'Jade', 'Kai', 'Lena', 'Max', 'Nora', 'Otis', 'Pia', 'Quinn', 'Rex',
  'Sara', 'Theo', 'Uma', 'Vera', 'Wes', 'Xena', 'Yuri', 'Zoe'];
export const survivors = party.map(({at, ...stats}) => ({ ...stats, position: idAt(at), facing: 1 }));

export const tiles = Array.from({ length: width * rows }, (_, id) => {
  const x = id % width, y = Math.floor(id / width);
  return { id, x, y, ...terrain(x,y) };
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
const reserved = new Set([...deployment, ...ambush.flat().map(idAt), packId, bonusPackId]);
const spawnTiles = tiles.filter(tile => !reserved.has(tile.id) && !tile.exit && !tile.object && survivors.every(unit => {
  const origin = tiles[unit.position];
  return (tile.x - origin.x) ** 2 + (tile.y - origin.y) ** 2 > safeRadius ** 2;
}));
export const maxZombieCount = deployment.length + spawnTiles.length;

export function clampZombieCount(count) {
  return Math.max(1, Math.min(maxZombieCount,
    Number.isFinite(count) ? Math.trunc(count) : initialZombieCount));
}

function zombie(i, position) {
  return { name: 'Zombie ' + (zombieNames[i] ?? String(i + 1)),
    position, enemy: true, actions: 0, facing: -1, ...walker, maxHp: walker.hp };
}

export function createSquad(count = initialZombieCount, random = Math.random) {
  const available = [...spawnTiles];
  const units = survivors.map(unit => ({ enemy: false, ...unit, ...freshReserve(unit.name), actions: 0, maxHp: unit.hp }));
  for (let i = 0; i < clampZombieCount(count); i++) {
    const position = deployment[i] ?? available.splice(Math.floor(random() * available.length), 1)[0].id;
    units.push(zombie(i, position));
  }
  return units;
}

function distanceSquared(a,b) {
  return (a.x-b.x)**2 + (a.y-b.y)**2;
}

// Choose a shortest approach and stop short of any occupied destination.
function pursuitPath(routes, target, allowance) {
  for (const [id, path] of routes) {
    if (!inReach(id, target)) continue;
    for (let i = Math.min(path.length, allowance) - 1; i >= 0; i--) {
      if (routes.has(path[i])) return path.slice(0, i + 1);
    }
  }
  return [];
}

function stepFacing(from, to) {
  const a = tiles[from], b = tiles[to];
  return Math.sign(b.x - a.x - b.y + a.y);
}

export class Battle {
  constructor(count = initialZombieCount, random = Math.random) {
    this.turn = 1;
    this.revealed = [];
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
    const index = this.units.indexOf(this.active);
    const order = [...this.units.slice(index), ...this.units.slice(0,index)].filter(u => u.hp > 0);
    return order[Math.max(0,offset - Number(!this.active.hp)) % order.length];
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

  get actions() { return this.active.actions; }
  get actionsComplete() { return !this.actions || !this.active.hp; }

  beginTurn() {
    this.active.actions = maxActions(this.active);
    if (!this.active.enemy) this.active.endStamina = null;
    this.active.lastTarget = null;
    this.undoState = null;
    this.pendingAmbushes = [];
    this.resetSelection();
    this.updateRoutes();
  }

  resetSelection() {
    this.target = this.plannedEnemy = null;
    this.moveCount = this.attackKey = null;
  }

  updateRoutes() {
    const actor = this.active;
    this.routes = new Map();
    if (this.actionsComplete || this.outcome || (actor.enemy && !this.prey)) return;
    const blocked = new Set(this.living.filter(u => u.enemy !== actor.enemy).map(u => u.position));
    const limit = actor.enemy ? tiles.length : stride * actor.actions;
    const routes = routesFrom(this.position, limit, blocked);
    for (const unit of this.living) routes.delete(unit.position);
    if (!actor.enemy) {
      const affordable = new Set();
      for (let d=1; d<=limit; d++) {
        if (movementOptions(d,actor.stamina,actor.actions).some(o=>o.available)) affordable.add(d);
      }
      for (const [id,path] of routes) if (!affordable.has(path.length)) routes.delete(id);
    }
    this.routes = routes;
  }

  get adjacent() {
    return this.living.filter(u => u.enemy !== this.active.enemy && inReach(this.position,u.position));
  }

  get targets() {
    if (this.actionsComplete || this.outcome) return [];
    if (!this.active.enemy && !Object.values(balance.attacks).some(a=>canPay(a,this.active.stamina))) return [];
    const targets = this.adjacent;
    if (this.active.enemy) return targets;
    return targets.sort((a,b) => {
      const p = tiles[a.position], q = tiles[b.position];
      return (p.x-p.y) - (q.x-q.y) || p.y-q.y;
    });
  }

  get path() { return this.routes.get(this.target); }

  moveChoices(path, attack = false) {
    if (!path || this.active.enemy) return [];
    const options = movementOptions(path.length,this.active.stamina,this.actions - Number(attack));
    return options.filter(o => o.available &&
      (!attack || Object.values(balance.attacks).some(a => canPay(a,this.active.stamina-o.cost))));
  }

  get moveOptions() { return this.moveChoices(this.path,!!this.plannedEnemy); }
  get movement() { return this.moveOptions.find(o => o.count === this.moveCount); }

  get movementStops() {
    let steps = 0;
    return (this.movement?.segments ?? []).map(length => {
      steps += length;
      return this.path[steps-1];
    });
  }

  chooseMovement(count) {
    if (!this.moveOptions.some(o => o.count === count)) return false;
    this.moveCount = count;
    if (this.plannedEnemy && !this.attackOptions.some(a=>a.key===this.attackKey)) this.defaultAttack();
    return true;
  }

  planStrike(enemy) {
    if (!enemy?.enemy || !enemy.hp || !this.units.includes(enemy) || this.active.enemy ||
        this.actions < 2 || this.outcome || inReach(this.position, enemy.position)) return false;
    for (const [id,path] of this.routes) {
      if (!inReach(id,enemy.position)) continue;
      const choice = this.moveChoices(path,true)[0];
      if (!choice) continue;
      this.target = id;
      this.plannedEnemy = enemy;
      this.moveCount = choice.count;
      this.defaultAttack();
      return true;
    }
    return false;
  }

  select(id) {
    this.resetSelection();
    if (id == null || this.outcome || this.actionsComplete) return;
    if (this.targets.some(u=>u.position===id)) {
      this.target = id;
      if (!this.active.enemy) this.defaultAttack();
    } else if (this.routes.has(id)) {
      this.target = id;
      this.moveCount = this.moveOptions[0]?.count;
    }
  }

  get opponent() {
    if (this.target === null || this.actionsComplete) return;
    if (!this.plannedEnemy) return this.targets.find(u=>u.position===this.target);
    if (this.plannedEnemy.hp && inReach(this.target,this.plannedEnemy.position)) return this.plannedEnemy;
  }

  pushPath(target, from, distance) {
    const a = tiles[from], b = tiles[target.position];
    const path = [];
    for (let i=1; i<=distance; i++) {
      const tile = tileAt(b.x+i*(b.x-a.x),b.y+i*(b.y-a.y));
      if (!tile || tile.object || this.living.some(u=>u !== this.active && u.position === tile.id)) break;
      path.push(tile.id);
    }
    return path;
  }

  get attackOptions() {
    const target = this.opponent;
    if (!target || this.active.enemy) return [];
    const move = this.movement;
    const stamina = this.active.stamina - (move?.cost ?? 0);
    if (this.plannedEnemy && !move) return [];
    const options = [];
    for (const [key,attack] of Object.entries(balance.attacks)) {
      if (!canPay(attack,stamina)) continue;
      const displacement = this.pushPath(target, move ? this.target : this.position, target.hp > attack.damage ? attack.push : 0);
      if (attack.damage || displacement.length) options.push({key,...attack,displacement});
    }
    return options;
  }

  defaultAttack() {
    const options = this.attackOptions;
    this.attackKey = (options.find(o=>o.key===balance.survivor.defaultAttack) ?? options[0])?.key ?? null;
  }

  chooseAttack(key) {
    if (!this.attackOptions.some(o=>o.key===key)) return false;
    this.attackKey = key;
    return true;
  }

  get forecast() {
    const target = this.opponent;
    if (!target) return null;
    const followUp = this.active.enemy && this.active.lastTarget === target;
    const defense = this.active.enemy ? reaction(target,followUp) : null;
    const attack = defense ? null : this.attackOptions.find(o=>o.key===this.attackKey);
    const damage = Math.min(target.hp,defense?.loss ?? attack?.damage ?? 0);
    return { target, before:target.hp, after:target.hp-damage, damage, attack, defense,
      followUp, valid:!!(defense || attack), impactId:target.position };
  }

  cycleTarget(direction) {
    const choices = this.targets;
    if (!choices.length) return;
    const current = choices.findIndex(u => u.position === this.target);
    const index = current < 0 ? (direction < 0 ? choices.length - 1 : 0) :
      (current + direction + choices.length) % choices.length;
    this.select(choices[index].position);
  }

  spend(actions, cost = 0) {
    this.active.actions -= actions;
    if (!this.active.enemy) this.active.stamina -= cost;
    this.active.lastTarget = null;
    this.undoState = null;
    this.resetSelection();
  }

  strike() {
    const hit = this.forecast;
    if (!hit?.valid || this.plannedEnemy || this.outcome) return;
    const { target, defense, attack } = hit;
    this.facing = stepFacing(this.position,target.position);
    this.spend(1,attack?.cost);
    target.hp = hit.after;
    if (defense) {
      this.active.lastTarget = target;
      target.stamina -= defense.cost;
      this.active.hp = Math.max(0,this.active.hp-defense.counter);
      if (!this.active.hp) this.active.actions = 0;
    } else if (attack.displacement.length) {
      target.position = attack.displacement.at(-1);
    }
    this.updateRoutes();
    return hit;
  }

  get restRecovery() {
    return this.active.enemy || this.actionsComplete || this.outcome ? 0 : restGain(this.active,this.adjacent.length);
  }

  get passRecovery() {
    return this.active.enemy || this.actionsComplete || this.outcome ? 0 : restGain(this.active,this.adjacent.length,this.actions);
  }

  rest() {
    const gain = this.restRecovery;
    if (!gain) return false;
    this.spend(1);
    this.active.stamina += gain;
    this.updateRoutes();
    return true;
  }

  setDefense(key) {
    if (this.active.enemy || this.actionsComplete || !balance.fallback.includes(key)) return false;
    this.active.defense = key;
    return true;
  }

  get canPickUp() {
    return !this.outcome && !this.active.enemy && !this.actionsComplete &&
      ((this.position === packId && !this.hasPack) ||
       (this.position === bonusPackId && !this.hasBonusPack));
  }

  pickUp() {
    if (!this.canPickUp) return false;
    this.spend(1);
    if (this.position === packId) this.hasPack = true;
    else this.hasBonusPack = true;
    this.updateRoutes();
    return true;
  }

  reveal(index) {
    if (this.revealed.includes(index)) return [];
    this.revealed.push(index);
    const first = this.units.length;
    const occupied = new Set(this.living.map(u => u.position));
    for (const point of ambush[index]) {
      let id = idAt(point);
      // A survivor or roaming walker may already be on the original marker.
      if (occupied.has(id)) {
        const origin = tiles[id];
        const free = tiles.filter(t => !t.object && !t.exit && !occupied.has(t.id) &&
          t.id !== packId && t.id !== bonusPackId);
        const nearest = free.reduce((best,t) =>
          distanceSquared(t,origin) < distanceSquared(best,origin) ? t : best);
        id = nearest.id;
      }
      occupied.add(id);
      this.units.push(zombie(this.units.length - survivors.length, id));
    }
    return this.units.slice(first);
  }

  // Record crossings in path order. No walkers exist until the survivor finishes acting.
  checkAmbush(id) {
    if (this.active.enemy) return;
    ambush.forEach((group,index) => {
      if (this.revealed.includes(index) || this.pendingAmbushes.includes(index)) return;
      if (distanceSquared(tiles[id],tiles[idAt(group[1])]) <= ambushRadius**2) {
        this.pendingAmbushes.push(index);
      }
    });
  }

  resolveAmbushes() {
    const target = this.position;
    const walkers = this.pendingAmbushes.flatMap(index => this.reveal(index));
    this.pendingAmbushes = [];
    const blocked = new Set(this.living.filter(u => !u.enemy).map(u => u.position));
    return walkers.map(unit => {
      const steps = [unit.position];
      if (!inReach(unit.position, target)) {
        const routes = routesFrom(unit.position, tiles.length, blocked);
        for (const other of this.living) routes.delete(other.position);
        steps.push(...pursuitPath(routes, target, ambushSteps));
        if (steps.length > 1) {
          unit.position = steps.at(-1);
          unit.facing = stepFacing(steps.at(-2), unit.position);
        }
      }
      return { unit, steps };
    });
  }

  move() {
    const path = this.path, actor = this.active;
    if (!path || this.actionsComplete || this.outcome) return;
    const move = this.movement;
    const actionCost = actor.enemy ? Math.ceil(path.length/balance.zombie.steps) : move?.count;
    if (!actionCost || actionCost > this.actions) return;
    if (this.plannedEnemy && !this.forecast?.valid) return;
    if (this.living.some(u => u.position===this.target ||
        (u.enemy !== actor.enemy && path.includes(u.position)))) return;
    const steps = [this.position,...path];
    const previous = { position:this.position, facing:this.facing, stamina:actor.stamina, actions:this.actions };
    this.position = this.target;
    this.facing = stepFacing(steps.at(-2),this.position);
    this.spend(actionCost,move?.cost);
    if (!actor.enemy) {
      this.undoState = { previous, pending:[...this.pendingAmbushes] };
      for (const id of path) this.checkAmbush(id);
    }
    this.updateRoutes();
    return steps;
  }

  get canUndo() { return !!this.undoState; }

  undo() {
    if (!this.canUndo) return;
    Object.assign(this.active,this.undoState.previous);
    this.pendingAmbushes = this.undoState.pending;
    this.undoState = null;
    this.resetSelection();
    this.updateRoutes();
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
    if (!this.active.enemy || this.actionsComplete || this.targets.length) return;
    const prey = this.prey;
    if (!prey) return;
    // Cross an ally in a single animation only when both steps can be paid.
    const step = balance.zombie.steps;
    let path = pursuitPath(this.routes,prey.position,step);
    if (!path.length && this.actions > 1) path = pursuitPath(this.routes,prey.position,step*this.actions);
    if (!path.length) {
      const blocked = new Set(this.living.map(u=>u.position));
      const routes = routesFrom(this.position,tiles.length,blocked);
      path = pursuitPath(routes,prey.position,step);
    }
    if (!path.length) return;
    this.select(path.at(-1));
    return this.move();
  }

  endTurn({ pauseForAmbush = false } = {}) {
    if (this.outcome) return;
    // Resolve unused AP at the final position before a pending ambush changes adjacency.
    if (!this.active.enemy) {
      this.active.stamina += this.passRecovery;
      // Reactions can spend more stamina before the next personal turn.
      this.active.endStamina = this.active.stamina;
    }
    this.active.actions = 0;
    if (this.pendingAmbushes.length) {
      this.undoState = null;
      this.resetSelection();
      this.routes.clear();
      const moves = this.resolveAmbushes();
      // Keep the speaker active until the animation hands control to the next unit.
      if (pauseForAmbush && moves.length) return moves;
    }
    const next = this.upcoming(1);
    if (this.units.indexOf(next) <= this.units.indexOf(this.active)) {
      this.turn++;
      for (const unit of this.living) if (!unit.enemy) addDailyFatigue(unit);
    }
    this.active = next;
    if (!next.enemy) recover(next);
    this.beginTurn();
  }
}
