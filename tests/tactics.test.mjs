import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, routesFrom, tiles, start, stride, inReach, tileAt, createSquad, survivors, safeRadius, maxZombieCount, clampZombieCount } from '../src/core/tactics.js';

const playable = tiles.filter(t => !t.object);

// Preserve the original encounter for deterministic combat regression tests.
function originalBattle() {
  const battle = new Battle();
  const positions = [[11, 4], [3, 4], [13, 10], [7, 2], [11, 14]];
  positions.forEach(([x,y], i) => battle.units[i + 2].position = tileAt(x,y).id);
  battle.beginTurn();
  return battle;
}

test('every unoccupied square is accessible across turns', () => {
  const reachable = routesFrom(start, tiles.length);
  assert.equal(reachable.size, playable.length - 1);
  for (const tile of playable) assert.ok(tile.id === start || reachable.has(tile.id));
});

test('paths respect movement allowance, occupied tiles, elevation and grid edges', () => {
  for (const origin of playable) {
    const routes = routesFrom(origin.id);
    assert.ok(routes.size > 0);
    assert.ok(!routes.has(origin.id));
    for (const [destination, path] of routes) {
      assert.ok(path.length <= stride);
      let last = origin;
      for (const id of path) {
        const tile = tiles[id];

        assert.ok(!tile.object);
        assert.equal(Math.abs(last.x - tile.x) + Math.abs(last.y - tile.y), 1);
        assert.ok(Math.abs(last.height - tile.height) <= 1);
        last = tile;
      }
      assert.equal(last.id, destination);
    }
  }
});

test('one move per turn, with undo until the turn ends', () => {
  const battle = originalBattle();
  const destination = battle.routes.keys().next().value;
  battle.select(battle.units[2].position);
  assert.equal(battle.move(), undefined);
  battle.select(destination);
  battle.move();
  assert.equal(battle.position, destination);
  battle.select(start);
  assert.equal(battle.move(), undefined);
  battle.undo();
  assert.equal(battle.position, start);
  assert.equal(battle.turn, 1);
  battle.select(destination);
  battle.move();
  battle.endTurn();
  assert.equal(battle.turn, 2);
  const teammateStart = battle.position;
  assert.equal(battle.units[0].position, destination);
  assert.notEqual(teammateStart, destination);
  assert.ok(!battle.routes.has(destination));
  for (let i = 0; i < 6; i++) battle.endTurn();
  battle.undo();
  assert.equal(battle.position, destination);
});

test('pursuit alone respects occupancy and does not apply attack damage', () => {
  const battle = originalBattle();
  assert.deepEqual(battle.units.map(u => u.speed), [4,5,2,2,2,2,2]);
  for (let i = 0; i < 70; i++) {
    const occupied = new Set(battle.units.map(u => u.position));
    assert.equal(occupied.size, 7);
    assert.ok(!tiles[battle.position].object);
    if (battle.active.enemy) {
      const steps = battle.pursue();
      if (i < 7) assert.equal(steps.length, 3);
      if (steps) {
        assert.ok(steps.length <= 3);
        for (const id of steps.slice(1)) assert.ok(!occupied.has(id));
      }
    }
    battle.endTurn();
  }
  assert.deepEqual(battle.units.slice(0,2).map(u => u.hp), [100,100]);
});

function encounter() {
  const battle = originalBattle();
  const [, , ana, bob, , dana] = battle.units;
  ana.position = tileAt(3, 11).id;
  bob.position = tileAt(4, 10).id;
  bob.hp = 20;
  dana.position = tileAt(5, 11).id;
  battle.beginTurn();
  return { battle, ana, bob, dana };
}

test('melee requires a shared edge and at most one level of elevation', () => {
  assert.equal(inReach(start, start), false);
  assert.equal(inReach(start, tileAt(5, 12).id), false);
  assert.equal(inReach(start, tileAt(4, 9).id), false);
  assert.equal(inReach(start, tileAt(4, 12).id), true);
  const high = tileAt(4, 12);
  const original = high.height;
  try {
    high.height = tiles[start].height + 2;
    assert.equal(inReach(start, high.id), false);
    assert.equal(inReach(high.id, start), false);
  } finally {
    high.height = original;
  }
});

test('preview and target cycling are reversible and never damage a unit', () => {
  const { battle, ana, bob, dana } = encounter();
  assert.deepEqual(battle.targets, [ana, bob, dana]);
  battle.select(ana.position);
  assert.deepEqual(battle.forecast, { target: ana, before: 40, damage: 20, after: 20 });
  battle.cycleTarget(-1);
  assert.equal(battle.forecast.target, dana);
  battle.cycleTarget(1);
  battle.cycleTarget(1);
  assert.equal(battle.forecast.target, bob);
  assert.equal(battle.forecast.after, 0);
  battle.select(null);
  assert.equal(battle.forecast, null);
  assert.equal(battle.strike(), undefined);
  assert.equal(battle.attacked, false);
  assert.deepEqual([ana.hp, bob.hp, dana.hp], [40, 20, 40]);
});

test('allies, distant enemies and defeated units cannot be attacked', () => {
  const b = originalBattle();
  b.units[1].position = tileAt(3, 11).id;
  b.units[2].position = tileAt(5, 11).id;
  b.units[2].hp = 0;
  b.beginTurn();
  for (const u of b.units) {
    b.select(u.position);
    assert.equal(b.forecast, null);
    assert.equal(b.strike(), undefined);
  }
  assert.equal(b.attacked, false);
});

test('strike then move through the opened tile, without a second action or undo', () => {
  const { battle, ana, bob } = encounter();
  assert.equal(battle.routes.has(bob.position), false);
  battle.select(bob.position);
  assert.equal(battle.strike().after, 0);
  assert.ok(!battle.living.includes(bob));
  assert.equal(battle.moved, false);
  assert.deepEqual(battle.routes.get(bob.position), [bob.position]);
  battle.select(ana.position);
  assert.equal(battle.strike(), undefined);
  assert.equal(ana.hp, 40);
  battle.select(bob.position);
  assert.deepEqual(battle.move(), [start, bob.position]);
  assert.equal(battle.canUndo, false);
  battle.undo();
  assert.equal(battle.position, bob.position);
  assert.equal(battle.move(), undefined);
  assert.equal(battle.strike(), undefined);
  battle.endTurn();
  assert.equal(battle.active.name, 'Ivy');
  assert.equal(battle.attacked, false);
  assert.equal(battle.moved, false);
  assert.equal(battle.upcoming(2).name, 'Zombie Carl');
});

test('move then strike, with cancellation and undo only before committing damage', () => {
  const b = originalBattle();
  const ana = b.units[2];
  ana.position = tileAt(4, 9).id;
  const destination = tileAt(4, 10).id;
  b.beginTurn();
  assert.equal(b.targets.length, 0);
  for (const undo of [true, false]) {
    b.select(destination);
    b.move();
    assert.deepEqual(b.targets, [ana]);
    b.select(ana.position);
    b.select(null);
    assert.equal(b.position, destination);
    assert.equal(b.canUndo, true);
    if (undo) b.undo();
  }
  b.select(ana.position);
  assert.equal(b.strike().damage, 20);
  b.undo();
  assert.equal(b.position, destination);
  assert.equal(ana.hp, 20);
  assert.deepEqual(b.targets, []);
  assert.equal(b.move(), undefined);
});

test('a zombie can move two squares, attack and skip a fallen survivor in turn order', () => {
  const b = originalBattle();
  const [finn, ivy, ana, bob] = b.units;
  finn.hp = 10;
  ana.position = tileAt(7, 11).id;
  ivy.position = tileAt(9, 13).id;
  b.endTurn();
  b.endTurn();
  assert.equal(b.active, ana);
  assert.equal(b.pursue().length, 3);
  assert.deepEqual(b.targets, [finn]);
  b.cycleTarget(1);
  assert.equal(b.strike().damage, 10);
  assert.equal(b.strike(), undefined);
  assert.equal(b.active, ana);
  assert.equal(b.upcoming(1), bob);
  assert.equal(b.upcoming(5), ivy);
  b.endTurn();
  assert.equal(b.active, bob);
  assert.equal(b.outcome, null);
});

for (const fight of [false, true]) {
  test(fight ? 'survivors can clear the map' : 'the last survivor falling ends the game', () => {
    const b = originalBattle();
    while (!b.outcome && b.turn < 100) {
      assert.ok(b.active.hp > 0);
      if (b.active.enemy) b.pursue();
      if ((b.active.enemy || fight) && b.targets.length) {
        b.cycleTarget(1);
        const hit = b.strike();
        assert.equal(hit.damage, b.active.enemy ? 10 : 20);
        assert.equal(hit.target.hp, hit.after);
      }
      b.endTurn();
    }
    assert.equal(b.outcome, fight ? 'Victory' : 'Defeat');
    const lastTurn = b.turn;
    b.endTurn();
    assert.equal(b.turn, lastTurn);
    assert.deepEqual(b.targets, []);
    assert.equal(originalBattle().outcome, null);
  });
}

test('random spawns exclude both radius-four disks, occupied tiles and obstacles', () => {
  for (const count of [1, 3, 5, 10, 15, 50, maxZombieCount, maxZombieCount + 5]) {
    for (let i = 0; i < 20; i++) {
      const units = createSquad(count);
      assert.equal(units.length, clampZombieCount(count) + 2);
      assert.equal(new Set(units.map(unit => unit.position)).size, units.length);
      assert.equal(new Set(units.map(unit => unit.name)).size, units.length);
      assert.deepEqual(units.slice(0,2).map(unit => unit.position), survivors.map(unit => unit.position));
      for (const zombie of units.slice(2)) {
        const tile = tiles[zombie.position];
        assert.ok(!tile.object);
        assert.equal(zombie.hp, 40);
        for (const survivor of survivors) {
          const origin = tiles[survivor.position];
          assert.ok((tile.x - origin.x) ** 2 + (tile.y - origin.y) ** 2 > safeRadius ** 2);
        }
      }
    }
  }
});

test('a different random sequence changes positions and a replay restores all units', () => {
  const a = new Battle(10, () => 0);
  const b = new Battle(10, () => .9);
  assert.notDeepEqual(a.units.slice(2).map(unit => unit.position), b.units.slice(2).map(unit => unit.position));
  a.units[0].hp = 10;
  a.units[2].hp = 0;
  a.endTurn();
  const replay = new Battle(a.zombieCount + 5);
  assert.equal(replay.zombieCount, 15);
  assert.equal(replay.turn, 1);
  assert.equal(replay.active.name, 'Finn');
  assert.equal(replay.units[0].hp, 100);
  assert.equal(replay.living.length, 17);
  assert.equal(new Battle(replay.zombieCount - 2).zombieCount, 13);
  assert.equal(clampZombieCount(-1), 1);
  assert.equal(clampZombieCount(maxZombieCount + 5), maxZombieCount);
  assert.equal(new Battle().zombieCount, 5);
});

test('a player with movement remaining can keep playing even without an attack target', () => {
  const b = originalBattle();
  assert.equal(b.targets.length, 0);
  assert.equal(b.actionsComplete, false);
  b.select(b.routes.keys().next().value);
  b.move();
  assert.equal(b.actionsComplete, true);
  b.undo();
  assert.equal(b.actionsComplete, false);
});

test('moving next to a zombie keeps the attack available', () => {
  const b = originalBattle();
  const ana = b.units[2];
  ana.position = tileAt(4, 9).id;
  b.beginTurn();
  b.select(tileAt(4, 10).id);
  b.move();
  assert.equal(b.actionsComplete, false);
  b.select(ana.position);
  b.strike();
  assert.equal(b.actionsComplete, true);
});

test('attacking first keeps the move available; moving then completes the turn', () => {
  const { battle, bob } = encounter();
  battle.select(bob.position);
  battle.strike();
  assert.equal(battle.actionsComplete, false);
  battle.select(bob.position);
  battle.move();
  assert.equal(battle.actionsComplete, true);
});

test('a fully blocked survivor can end automatically, but an adjacent attack keeps the turn open', () => {
  const b = originalBattle();
  b.routes.clear();
  assert.equal(b.actionsComplete, true);
  const ana = b.units[2];
  ana.position = tileAt(4, 10).id;
  assert.equal(b.actionsComplete, false);
  b.select(ana.position);
  b.strike();
  assert.equal(b.actionsComplete, true);
});
