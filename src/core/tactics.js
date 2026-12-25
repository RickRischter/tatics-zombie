import { balance, freshReserve, addDailyFatigue, maxActions, recover, restGain,
  movementOptions, canPay, reaction } from './fatigue.js';
import { meadow, escape } from './missions.js';

// The original public helpers default to Meadow Ridge for map tools.
export const { width:size, rows, packId, bonusPackId, survivors, tiles, tileAt } = meadow;
const { deployment, ambush } = meadow;
export const stride = balance.survivor.movement.length;
export const start = survivors[0].position;
export const initialZombieCount = deployment.length;
export const safeRadius = 4;
const zombieNames = ['Ana', 'Bob', 'Carl', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana',
  'Ian', 'Jade', 'Kai', 'Lena', 'Max', 'Nora', 'Otis', 'Pia', 'Quinn', 'Rex',
  'Sara', 'Theo', 'Uma', 'Vera', 'Wes', 'Xena', 'Yuri', 'Zoe'];
// A legal approach square is also a legal melee square.
export function inReach(from, to, board = meadow) {
  const { tiles } = board;
  const a = tiles[from], b = tiles[to];
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

// Breadth-first search gives a shortest legal route to each destination.
// Routes exclude their starting tile, so route.length is also the movement cost.
export function routesFrom(origin, limit = stride, occupied = new Set(), board = meadow) {
  const { tiles, tileAt } = board;
  const routes = new Map([[origin, []]]);
  const queue = [origin];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const { x, y } = tiles[current];
    const path = routes.get(current);
    if (path.length >= limit) continue;
    for (const next of [tileAt(x + 1, y), tileAt(x - 1, y), tileAt(x, y - 1), tileAt(x, y + 1)]) {
      if (!next || next.object || occupied.has(next.id) || routes.has(next.id)) continue;
      routes.set(next.id, [...path, next.id]);
      queue.push(next.id);
    }
  }
  routes.delete(origin);
  return routes;
}

// Extra enemies requested on the briefing screen use random empty tiles.
const reserved = new Set([...deployment, ...ambush.flat(), packId, bonusPackId]);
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
    position, enemy: true, actions: 0, facing: -1, hp: balance.zombie.hp, maxHp: balance.zombie.hp };
}

export function createSquad(count = initialZombieCount, random = Math.random, mission = meadow) {
  const { deployment, survivors } = mission;
  const available = mission === meadow ? [...spawnTiles] : [];
  const total = mission === meadow ? clampZombieCount(count) : deployment.length;
  const units = survivors.map(unit => ({ enemy: false, ...unit, ...freshReserve(unit.name), actions: 0, maxHp: unit.hp }));
  for (let i = 0; i < total; i++) {
    const position = deployment[i] ?? available.splice(Math.floor(random() * available.length), 1)[0].id;
    units.push(zombie(i, position));
  }
  return units;
}

function distanceSquared(a,b) {
  return (a.x-b.x)**2 + (a.y-b.y)**2;
}

function tileDistance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// One orthogonal step can improve the distance by at most one tile.
// Keep east/west/north/south order when several neighbors improve it.
function closerStep(origin, routes, targets, tiles) {
  const distance = tile => Math.min(...targets.map(id => tileDistance(tile, tiles[id])));
  const current = distance(tiles[origin]);
  for (const id of routes.keys()) {
    if (distance(tiles[id]) < current) return id;
  }
}

function stepFacing(from, to, tiles) {
  const a = tiles[from], b = tiles[to];
  return Math.sign(b.x - a.x - b.y + a.y);
}

export class Battle {
  constructor(count = initialZombieCount, random = Math.random, mission = meadow) {
    this.mission = mission;
    this.tiles = mission.tiles;
    this.tileAt = mission.tileAt;
    this.arrivals = [];
    this.emerging = [];
    this.waveTurn = 0;
    this.deferred = [];
    this.retryPass = null;
    this.turn = 1;
    this.revealed = [];
    this.hasPack = false;
    this.hasBonusPack = false;
    this.units = createSquad(count, random, mission);
    this.zombieCount = this.units.length - mission.survivors.length;
    this.active = this.units[0];
    this.beginTurn();
  }

  static escape() {
    return new Battle(undefined, undefined, escape);
  }

  get warnings() {
    return this.waveTurn ? [] : this.mission.warnings;
  }

  spawnAt(id) {
    const unit = zombie(this.units.length - this.mission.survivors.length, id);
    this.arrivals.push(id);
    this.units.push(unit);
    return unit;
  }

  resolveWave() {
    if (!this.warnings.length) return;
    const occupied = new Set(this.living.map(unit => unit.position));
    this.emerging = this.warnings.filter(id => !occupied.has(id)).map(id => this.spawnAt(id));
    // The wave consumes every site, including those blocked by living units.
    this.waveTurn = this.turn;
  }

  // Keep unit identities stable even when someone earlier in the order dies.
  get living() { return this.units.filter(unit => unit.hp > 0); }
  upcoming(offset) {
    if (this.retryPass) {
      const pending = this.deferred.slice(0,this.retryPass.remaining).map(entry => entry.unit);
      const order = [this.active, ...pending, ...this.living];
      return order[offset];
    }
    const index = this.units.indexOf(this.active);
    const order = [...this.units.slice(index), ...this.units.slice(0,index)].filter(u => u.hp > 0);
    return order[Math.max(0,offset - Number(!this.active.hp)) % order.length];
  }
  get outcome() {
    const alive = this.living.filter(u => !u.enemy);
    if (!alive.length) return 'Defeat';
    if ((this.mission.packId == null || this.hasPack) && alive.every(u => this.tiles[u.position].exit)) return 'Victory';
    return null;
  }
  get position() { return this.active.position; }
  set position(value) { this.active.position = value; }
  get facing() { return this.active.facing; }
  set facing(value) { this.active.facing = value; }

  get actions() { return this.active.actions; }
  get actionsComplete() { return !this.actions || !this.active.hp; }

  beginTurn(actions = maxActions(this.active)) {
    this.active.actions = actions;
    if (!this.active.enemy) this.active.endStamina = null;
    this.active.lastTarget = null;
    this.undoState = null;
    this.pendingAmbushes = [];
    this.resetSelection();
    this.updateRoutes();
  }

  resetSelection() {
    this.target = this.plannedEnemy = null;
    this.moveKey = this.attackKey = null;
  }

  updateRoutes() {
    const actor = this.active;
    this.routes = new Map();
    if (this.actionsComplete || this.outcome || (actor.enemy && !this.detected.length)) return;
    const blocked = new Set(this.living.filter(u => actor.enemy || u.enemy !== actor.enemy).map(u => u.position));
    const limit = actor.enemy ? 1 : stride * actor.actions;
    const routes = routesFrom(this.position, limit, blocked, this.mission);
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
    return this.living.filter(u => u.enemy !== this.active.enemy && inReach(this.position,u.position,this.mission));
  }

  get targets() {
    if (this.actionsComplete || this.outcome) return [];
    if (!this.active.enemy && !Object.values(balance.attacks).some(a=>canPay(a,this.active.stamina))) return [];
    const targets = this.adjacent;
    if (this.active.enemy) return targets;
    return targets.filter(u=>this.attacksFrom(u,this.position,this.active.stamina).length).sort((a,b) => {
      const p = this.tiles[a.position], q = this.tiles[b.position];
      return (p.x-p.y) - (q.x-q.y) || p.y-q.y;
    });
  }

  get path() { return this.routes.get(this.target); }

  moveChoices(path, enemy = null) {
    if (!path || this.active.enemy) return [];
    const options = movementOptions(path.length,this.active.stamina,this.actions - Number(!!enemy));
    return options.filter(o => o.available &&
      (!enemy || this.attacksFrom(enemy,path.at(-1),this.active.stamina-o.cost).length));
  }

  get moveOptions() { return this.moveChoices(this.path,this.plannedEnemy); }
  get movement() { return this.moveOptions.find(o => o.key === this.moveKey); }

  get moveCount() { return this.movement?.count ?? null; }

  get movementStops() {
    let steps = 0;
    return (this.movement?.segments ?? []).map(length => {
      steps += length;
      return this.path[steps-1];
    });
  }

  chooseMovement(count, key) {
    const choice = this.moveOptions.find(o => o.count === count && (!key || o.key === key));
    if (!choice) return false;
    this.moveKey = choice.key;
    if (this.plannedEnemy && !this.attackOptions.some(a=>a.key===this.attackKey)) this.defaultAttack();
    return true;
  }

  planStrike(enemy) {
    if (!enemy?.enemy || !enemy.hp || !this.units.includes(enemy) || this.active.enemy ||
        this.actions < 2 || this.outcome || inReach(this.position, enemy.position,this.mission)) return false;
    for (const [id,path] of this.routes) {
      if (!inReach(id,enemy.position,this.mission)) continue;
      const choice = this.moveChoices(path,enemy)[0];
      if (!choice) continue;
      this.target = id;
      this.plannedEnemy = enemy;
      this.moveKey = choice.key;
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
      const choice = this.moveOptions[0];
      if (choice) this.moveKey = choice.key;
    }
  }

  get opponent() {
    if (this.target === null || this.actionsComplete) return;
    if (!this.plannedEnemy) return this.targets.find(u=>u.position===this.target);
    if (this.plannedEnemy.hp && inReach(this.target,this.plannedEnemy.position,this.mission)) return this.plannedEnemy;
  }

  pushPlan(target, from, distance) {
    const a = this.tiles[from], b = this.tiles[target.position];
    const displacement = [];
    let second;
    for (let i=1; i<=distance; i++) {
      const tile = this.tileAt(b.x+i*(b.x-a.x),b.y+i*(b.y-a.y));
      if (!tile || tile.object) break;
      const blocker = this.living.find(u=>u !== this.active && u.position === tile.id);
      if (blocker) {
        if (i !== 1 || distance !== 2 || !blocker.enemy) break;
        second = blocker;
      }
      displacement.push(tile.id);
    }
    if (second && displacement.length < 2) return { displacement:[] };
    return { displacement, second };
  }

  attacksFrom(target, from, stamina) {
    const options = [];
    for (const [key,attack] of Object.entries(balance.attacks)) {
      if (!canPay(attack,stamina)) continue;
      const plan = this.pushPlan(target,from,attack.push);
      if (!attack.push || plan.displacement.length) options.push({key,...attack,...plan});
    }
    return options;
  }

  get attackOptions() {
    const target = this.opponent;
    if (!target || this.active.enemy) return [];
    const move = this.movement;
    if (this.plannedEnemy && !move) return [];
    return this.attacksFrom(target,move ? this.target : this.position,this.active.stamina-(move?.cost ?? 0));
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
    this.emerging = [];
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
    this.facing = stepFacing(this.position,target.position,this.tiles);
    this.spend(1,attack?.cost);
    target.hp = hit.after;
    if (defense) {
      this.active.lastTarget = target;
      target.stamina -= defense.cost;
      this.active.hp = Math.max(0,this.active.hp-defense.counter);
      if (!this.active.hp) this.active.actions = 0;
    } else if (attack.displacement.length) {
      if (attack.second) attack.second.position = attack.displacement[1];
      target.position = attack.second ? attack.displacement[0] : attack.displacement.at(-1);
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
      ((this.position === this.mission.packId && !this.hasPack) ||
       (this.position === this.mission.bonusPackId && !this.hasBonusPack));
  }

  pickUp() {
    if (!this.canPickUp) return false;
    this.spend(1);
    if (this.position === this.mission.packId) this.hasPack = true;
    else this.hasBonusPack = true;
    this.updateRoutes();
    return true;
  }

  reveal(index) {
    if (this.revealed.includes(index)) return [];
    this.revealed.push(index);
    const first = this.units.length;
    const occupied = new Set(this.living.map(u => u.position));
    for (let id of this.mission.ambush[index]) {
      // A survivor or roaming walker may already be on the original marker.
      if (occupied.has(id)) {
        const origin = this.tiles[id];
        const free = this.tiles.filter(t => !t.object && !t.exit && !occupied.has(t.id) &&
          t.id !== this.mission.packId && t.id !== this.mission.bonusPackId);
        const nearest = free.reduce((best,t) =>
          distanceSquared(t,origin) < distanceSquared(best,origin) ? t : best);
        id = nearest.id;
      }
      occupied.add(id);
      this.units.push(zombie(this.units.length - this.mission.survivors.length, id));
    }
    return this.units.slice(first);
  }

  // Record crossings in path order. No walkers exist until the survivor finishes acting.
  checkAmbush(id) {
    if (this.active.enemy) return;
    this.mission.ambush.forEach((group,index) => {
      if (this.revealed.includes(index) || this.pendingAmbushes.includes(index)) return;
      if (distanceSquared(this.tiles[id],this.tiles[group[1]]) <= this.mission.ambushRadius**2) {
        this.pendingAmbushes.push(index);
      }
    });
  }

  resolveAmbushes() {
    const target = this.position;
    const walkers = this.pendingAmbushes.flatMap(index => this.reveal(index));
    this.pendingAmbushes = [];

    return walkers.map(unit => {
      const steps = [unit.position];
      const blocked = new Set(this.living.map(u => u.position));
      for (let i = 0; i < this.mission.ambushSteps; i++) {
        const routes = routesFrom(unit.position, 1, blocked, this.mission);
        const step = closerStep(unit.position, routes, [target], this.tiles);
        if (step == null) break;
        unit.facing = stepFacing(unit.position, step, this.tiles);
        unit.position = step;
        steps.push(step);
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
        ((actor.enemy || u.enemy !== actor.enemy) && path.includes(u.position)))) return;
    const steps = [this.position,...path];
    const previous = { position:this.position, facing:this.facing, stamina:actor.stamina, actions:this.actions };
    this.position = this.target;
    this.facing = stepFacing(steps.at(-2),this.position,this.tiles);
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

  get detected() {
    const origin = this.tiles[this.position];
    return this.living.filter(unit => !unit.enemy &&
      distanceSquared(origin,this.tiles[unit.position]) <= this.mission.detectionRadius ** 2);
  }

  get prey() {
    const origin = this.tiles[this.position];
    return this.detected.sort((a,b) => tileDistance(origin,this.tiles[a.position]) -
      tileDistance(origin,this.tiles[b.position]))[0];
  }

  pursue() {
    if (!this.active.enemy || this.actionsComplete || this.targets.length) return;
    const targets = this.detected.map(unit => unit.position);
    const step = closerStep(this.position, this.routes, targets, this.tiles);
    if (step == null) {
      // Sleepers have nothing to pursue. Only blocked hunters keep their AP.
      if (targets.length) this.deferred.push({ unit:this.active, actions:this.actions });
      this.active.actions = 0;
      this.routes.clear();
      return;
    }
    this.select(step);
    return this.move();
  }

  nextRetry() {
    // New deferrals go to the back and cannot run again in the same pass.
    if (!this.retryPass?.remaining) {
      const size = this.deferred.length;
      if (!size || size === this.retryPass?.size) {
        this.retryPass = null;
        this.deferred = [];
        return;
      }
      this.retryPass = { size, remaining:size };
    }
    this.retryPass.remaining--;
    return this.deferred.shift();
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
    this.emerging = [];
    let next = this.retryPass ? this.living.find(u => !u.enemy) : this.upcoming(1);
    // Resolve the wave just before initiative wraps back to Finn.
    if (!next.enemy && this.warnings.length && this.units.indexOf(next) <= this.units.indexOf(this.active)) {
      this.resolveWave();
      next = this.upcoming(1);
    }
    if (this.units.indexOf(next) <= this.units.indexOf(this.active)) {
      const retry = this.nextRetry();
      if (retry) {
        this.active = retry.unit;
        this.beginTurn(retry.actions);
        return;
      }
      this.turn++;
      for (const unit of this.living) if (!unit.enemy) addDailyFatigue(unit);
    }
    this.active = next;
    if (!next.enemy) recover(next);
    this.beginTurn();
  }
}
