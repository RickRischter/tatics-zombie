import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, routesFrom, tiles, start, stride, inReach, tileAt, createSquad, survivors, safeRadius, maxZombieCount, clampZombieCount, initialZombieCount, packId } from '../src/core/tactics.js';

const playable = tiles.filter(t => !t.object);

// A compact five-enemy fixture near the new starting point.
function originalBattle() {
  const battle = new Battle(5);
  const positions = [[8, 22], [0, 19], [8, 23], [6, 21], [7, 24]];
  positions.forEach(([x,y], i) => battle.units[i + 3].position = tileAt(x,y).id);
  battle.beginTurn();
  return battle;
}

test('every unoccupied square is accessible across turns', () => {
  const reachable = routesFrom(start, tiles.length);
  assert.equal(reachable.size, playable.length - 1);
  for (const tile of playable) assert.ok(tile.id === start || reachable.has(tile.id));
});

test('paths respect movement allowance, occupied tiles and grid edges', () => {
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
        last = tile;
      }
      assert.equal(last.id, destination);
    }
  }
});

test('a movement order spends actions and can be undone before the next order', () => {
  const battle = originalBattle();
  const destination = battle.routes.keys().next().value;
  battle.select(battle.units[2].position);
  assert.equal(battle.move(), undefined);
  battle.select(destination);
  battle.move();
  assert.equal(battle.position, destination);
  assert.equal(battle.actions,2);
  assert.equal(battle.active.stamina,195);
  assert.ok(battle.routes.has(start));
  battle.undo();
  assert.equal(battle.position, start);
  assert.equal(battle.turn, 1);
  battle.select(destination);
  battle.move();
  battle.endTurn();
  assert.equal(battle.turn, 1);
  const teammateStart = battle.position;
  assert.equal(battle.units[0].position, destination);
  assert.notEqual(teammateStart, destination);
  assert.ok(!battle.routes.has(destination));
  for (let i = 0; i < 7; i++) battle.endTurn();
  battle.undo();
  assert.equal(battle.position, destination);
});

test('pursuit alone respects occupancy and does not apply attack damage', () => {
  const battle = originalBattle();
  assert.deepEqual(battle.units.slice(0,3).map(u => u.stamina), [200,190,200]);
  for (let i = 0; i < 70; i++) {
    const occupied = new Set(battle.units.map(u => u.position));
    assert.equal(occupied.size, 8);
    assert.ok(!tiles[battle.position].object);
    if (battle.active.enemy) {
      const steps = battle.pursue();
      if (i < 8) assert.ok(steps.length >= 2);
      if (steps) {
        assert.ok(steps.length <= 3);
        assert.ok(!occupied.has(steps.at(-1)));
        for (const id of steps.slice(1)) assert.ok(!battle.units.slice(0,3).some(u => u.position === id));
      }
    }
    battle.endTurn();
  }
  assert.deepEqual(battle.units.slice(0,3).map(u => u.hp), [100,100,100]);
});

function encounter() {
  const battle = originalBattle();
  const [, , , ana, bob, , dana] = battle.units;
  ana.position = tileAt(1, 22).id;
  bob.position = tileAt(2, 21).id;
  bob.hp = 20;
  dana.position = tileAt(3, 22).id;
  battle.beginTurn();
  return { battle, ana, bob, dana };
}

test('movement and melee ignore the four-level road cut', () => {
  const high = tileAt(2,21), low = tileAt(2,22);
  assert.equal(high.height-low.height,4);
  assert.equal(inReach(high.id,low.id),true);
  assert.ok(routesFrom(low.id,1).has(high.id));
  assert.equal(inReach(start,start),false);
  assert.equal(inReach(start,tileAt(3,23).id),false);
});

test('preview and target cycling are reversible and never damage a unit', () => {
  const { battle, ana, bob, dana } = encounter();
  assert.deepEqual(battle.targets, [ana, bob, dana]);
  battle.select(ana.position);
  assert.equal(battle.forecast.target,ana);
  assert.equal(battle.forecast.damage,30);
  assert.equal(battle.forecast.after,10);
  battle.cycleTarget(-1);
  assert.equal(battle.forecast.target, dana);
  battle.cycleTarget(1);
  battle.cycleTarget(1);
  assert.equal(battle.forecast.target, bob);
  assert.equal(battle.forecast.after, 0);
  battle.select(null);
  assert.equal(battle.forecast, null);
  assert.equal(battle.strike(), undefined);
  assert.equal(battle.actions, 3);
  assert.deepEqual([ana.hp, bob.hp, dana.hp], [40, 20, 40]);
});

test('allies, distant enemies and defeated units cannot be attacked', () => {
  const b = originalBattle();
  b.units[1].position = tileAt(1, 22).id;
  b.units[3].position = tileAt(3, 22).id;
  b.units[3].hp = 0;
  b.beginTurn();
  for (const u of b.units) {
    b.select(u.position);
    assert.equal(b.forecast, null);
    assert.equal(b.strike(), undefined);
  }
  assert.equal(b.actions, 3);
});

test('strike then move through the opened tile, undoing only the move', () => {
  const { battle, ana, bob } = encounter();
  assert.equal(battle.routes.has(bob.position), false);
  battle.select(bob.position);
  assert.equal(battle.strike().after, 0);
  assert.ok(!battle.living.includes(bob));
  assert.equal(battle.actions, 2);
  assert.deepEqual(battle.routes.get(bob.position), [bob.position]);
  assert.equal(battle.strike(), undefined);
  assert.equal(ana.hp, 40);
  battle.select(bob.position);
  assert.deepEqual(battle.move(), [start, bob.position]);
  assert.equal(battle.canUndo, true);
  battle.undo();
  assert.equal(battle.position,start);
  assert.equal(battle.actions,2);
  assert.equal(battle.active.stamina,155);
  assert.equal(bob.hp,0);
  assert.equal(battle.move(), undefined);
  assert.equal(battle.strike(), undefined);
  battle.endTurn();
  assert.equal(battle.active.name, 'Raul');
  assert.equal(battle.actions, 3);
  assert.equal(battle.active.stamina,190);
  assert.equal(battle.upcoming(3).name, 'Zombie Carl');
});

test('move then strike, with cancellation and undo only before committing damage', () => {
  const b = originalBattle();
  const ana = b.units[3];
  ana.position = tileAt(2, 20).id;
  const destination = tileAt(2, 21).id;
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
  assert.equal(b.strike().damage, 30);
  b.undo();
  assert.equal(b.position, destination);
  assert.equal(ana.hp,10);
  assert.deepEqual(b.targets,[ana]);
  assert.equal(b.move(), undefined);
});

test('a zombie can move one square, attack and skip a fallen survivor in turn order', () => {
  const b = originalBattle();
  const [finn, raul, lia, ana, bob] = b.units;
  finn.hp = 10;
  finn.defense = 'none';
  ana.position = tileAt(4, 22).id;
  raul.position = tileAt(13, 24).id;
  lia.position = tileAt(13, 25).id;
  b.endTurn();
  b.endTurn();
  b.endTurn();
  assert.equal(b.active, ana);
  assert.equal(b.pursue().length, 2);
  assert.deepEqual(b.targets, [finn]);
  b.cycleTarget(1);
  assert.equal(b.strike().damage, 10);
  assert.equal(b.strike(), undefined);
  assert.equal(b.active, ana);
  assert.equal(b.upcoming(1), bob);
  assert.equal(b.upcoming(5), raul);
  b.endTurn();
  assert.equal(b.active, bob);
  assert.equal(b.outcome, null);
});

for (const fight of [false, true]) {
  test(fight ? 'clearing the map alone is not victory' : 'the last survivor falling ends the game', () => {
    const b = originalBattle();
    // Give Carl and Eli an unobstructed approach past the roadside rocks.
    b.units[5].position = tileAt(0,22).id;
    b.units[7].position = tileAt(1,25).id;
    for (const u of b.living.filter(u=>!u.enemy)) u.defense = fight ? 'counter' : 'none';
    while (!b.outcome && b.living.some(u => u.enemy) && b.turn < 150) {
      assert.ok(b.active.hp > 0);
      while (!b.actionsComplete && !b.outcome) {
        if ((b.active.enemy || fight) && b.targets.length) {
          b.cycleTarget(1);
          if (!b.forecast.valid) break;
          const hit = b.strike();
          assert.equal(hit.target.hp,hit.after);
        } else if (!b.active.enemy || !b.pursue()) break;
      }
      b.endTurn();
    }
    if (fight) {
      assert.ok(!b.living.some(u => u.enemy));
      assert.equal(b.outcome, null);
      return;
    }
    assert.equal(b.outcome, 'Defeat');
    const lastTurn = b.turn;
    b.endTurn();
    assert.equal(b.turn, lastTurn);
    assert.deepEqual(b.targets, []);
    assert.equal(originalBattle().outcome, null);
  });
}

test('extra random spawns exclude all radius-four disks, occupied tiles and obstacles', () => {
  for (const count of [1, 3, 5, 10, 15, 50, maxZombieCount, maxZombieCount + 5]) {
    for (let i = 0; i < 20; i++) {
      const units = createSquad(count);
      assert.equal(units.length, clampZombieCount(count) + 3);
      assert.equal(new Set(units.map(unit => unit.position)).size, units.length);
      assert.equal(new Set(units.map(unit => unit.name)).size, units.length);
      assert.deepEqual(units.slice(0,3).map(unit => unit.position), survivors.map(unit => unit.position));
      for (const zombie of units.slice(3)) {
        const tile = tiles[zombie.position];
        assert.ok(!tile.object);
        assert.equal(zombie.hp, 40);
        if (units.indexOf(zombie) < initialZombieCount + 3) continue;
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
  assert.notDeepEqual(a.units.slice(3).map(unit => unit.position), b.units.slice(3).map(unit => unit.position));
  a.units[0].hp = 10;
  a.units[2].hp = 0;
  a.endTurn();
  const replay = new Battle(a.zombieCount + 5);
  assert.equal(replay.zombieCount, 15);
  assert.equal(replay.turn, 1);
  assert.equal(replay.active.name, 'Finn');
  assert.equal(replay.units[0].hp, 100);
  assert.equal(replay.living.length, 18);
  assert.equal(new Battle(replay.zombieCount - 2).zombieCount, 13);
  assert.equal(clampZombieCount(-1), 1);
  assert.equal(clampZombieCount(maxZombieCount + 5), maxZombieCount);
  assert.equal(new Battle().zombieCount, 9);
});

test('a player with movement remaining can keep playing even without an attack target', () => {
  const b = originalBattle();
  assert.equal(b.targets.length, 0);
  assert.equal(b.actionsComplete, false);
  b.select(b.routes.keys().next().value);
  b.move();
  assert.equal(b.actions,2);
  b.undo();
  assert.equal(b.actionsComplete, false);
});

test('moving next to a zombie keeps the attack available', () => {
  const b = originalBattle();
  const ana = b.units[3];
  ana.position = tileAt(2, 20).id;
  b.beginTurn();
  b.select(tileAt(2, 21).id);
  b.move();
  assert.equal(b.actionsComplete, false);
  b.select(ana.position);
  b.strike();
  assert.equal(b.actions,1);
});

test('attacking first keeps two actions available for movement', () => {
  const { battle, bob } = encounter();
  battle.select(bob.position);
  battle.strike();
  assert.equal(battle.actionsComplete, false);
  battle.select(bob.position);
  battle.move();
  assert.equal(battle.actions,1);
  assert.ok(battle.rest());
  assert.equal(battle.actionsComplete,true);
});

test('the last action can be used to strike even when all routes are blocked', () => {
  const b = originalBattle();
  b.routes.clear();
  b.active.actions = 1;
  assert.equal(b.actionsComplete,false);
  const ana = b.units[3];
  ana.position = tileAt(2, 21).id;
  assert.equal(b.actionsComplete, false);
  b.select(ana.position);
  b.strike();
  assert.equal(b.actionsComplete, true);
});

test('walkers detect the closest survivor inside a Euclidean radius of eight', () => {
  const b = new Battle(1);
  b.units[3].position = tileAt(11, 24).id;
  b.endTurn();
  b.endTurn();
  b.endTurn();
  assert.equal(b.prey, undefined);
  assert.equal(b.pursue(), undefined);
  b.position = tileAt(11, 23).id;
  b.beginTurn();
  assert.equal(b.prey.name, 'Raul');
  assert.equal(b.pursue().at(-1), tileAt(10,23).id);
});

test('the pack takes an action and victory needs all living survivors on exits', () => {
  const b = new Battle();
  b.position = packId-1;
  b.beginTurn();
  b.select(packId+1);
  assert.ok(b.move().includes(packId));
  assert.equal(b.hasPack, false);
  assert.equal(b.pickUp(), false);
  b.undo();
  b.select(packId);
  b.move();
  assert.equal(b.actionsComplete,false);
  assert.equal(b.hasPack,false);
  assert.ok(b.pickUp());
  assert.ok(b.actions === 1 && !b.canUndo);
  assert.equal(b.pickUp(), false);
  b.units[1].position = tileAt(54,0).id;
  b.units[2].position = tileAt(55,0).id;
  b.position = tileAt(56,1).id;
  assert.equal(b.outcome, null);
  b.beginTurn();
  b.select(tileAt(56,0).id);
  b.move();
  assert.equal(b.outcome, 'Victory');
});

test('survivors cross allies while blocked zombies hold instead of taking a detour', () => {
  const b = new Battle(2);
  const [a, friend, , z, other] = b.units;
  const at = x => tileAt(x, 22).id;
  a.position = at(4);
  friend.position = at(5);
  z.position = at(8);
  other.position = at(7);
  b.beginTurn();
  assert.deepEqual(b.routes.get(at(6)), [at(5), at(6)]);
  assert.ok(!b.routes.has(at(5)) && !b.routes.has(at(7)));
  b.endTurn();
  b.endTurn();
  b.endTurn();
  assert.ok(!b.routes.has(at(7)) && !b.routes.has(at(5)));
  assert.ok(b.routes.has(tileAt(8,21).id));
  assert.equal(b.pursue(), undefined);
  assert.equal(b.position, at(8));
  assert.ok(b.actionsComplete);
  assert.deepEqual(b.deferred, [{unit:z, actions:2}]);
});

test('a blocked nearest survivor takes priority over a longer open approach', () => {
  const b = new Battle(2);
  const [finn, raul, lia, walker, blocker] = b.units;
  finn.position = tileAt(6,22).id;
  raul.position = tileAt(11,22).id;
  lia.position = tileAt(2,24).id;
  walker.position = tileAt(8,22).id;
  blocker.position = tileAt(7,22).id;
  while (!b.active.enemy) b.endTurn();
  assert.equal(b.prey, finn);
  assert.equal(b.pursue(), undefined);
  assert.equal(walker.position, tileAt(8,22).id);

  // An equally close survivor on the open side makes that step worthwhile.
  raul.position = tileAt(10,22).id;
  b.endTurn();
  b.endTurn();
  assert.equal(b.active, walker);
  assert.deepEqual(b.pursue(), [tileAt(8,22).id, tileAt(9,22).id]);
});

test('the full team and all walkers share a round, including after casualties', () => {
  const b = new Battle();
  for (const unit of b.units) {
    assert.equal(b.active,unit);
    assert.equal(b.turn,1);
    b.endTurn();
  }
  assert.equal(b.turn,2);
  b.units[1].hp = 0;
  b.endTurn();
  assert.equal(b.active.name,'Lia');
  assert.equal(b.turn,2);
  b.units[0].hp = 0;
  while (b.turn === 2) b.endTurn();
  assert.equal(b.active.name,'Lia');
  assert.equal(b.turn,3);
  for (const u of b.units) if (u.enemy) u.hp = 0;
  b.endTurn();
  assert.equal(b.turn,4);
});

test('the 64 by 32 sketch defines blocked cliffs, three trios and four exits', () => {
  const b = new Battle();
  assert.equal(tiles.length,64*32);
  assert.equal(tiles.filter(t => t.object === 'ridge').length,619);
  assert.equal(tiles.filter(t => t.exit).length,4);
  assert.equal(b.units.length,12);
  const routes = routesFrom(start,tiles.length);
  assert.ok(tiles.filter(t => t.object === 'ridge').every(t => !routes.has(t.id)));
  for (const [x,y] of [[7,16],[17,19],[14,19],[31,15],[45,15]]) b.checkAmbush(tileAt(x,y).id);
  assert.deepEqual(b.pendingAmbushes,[]);
  for (const [x,y] of [[11,21],[40,20],[25,22]]) {
    b.position = tileAt(x,y).id;
    b.checkAmbush(b.position);
    const rush = b.endTurn({pauseForAmbush:true});
    assert.equal(rush.length,3);
    assert.equal(rush[1].steps[0],tileAt(x,y-3).id);
    for (const {unit,steps} of rush) {
      assert.equal(steps.length,3);
      const distance = id => Math.abs(tiles[id].x-x) + Math.abs(tiles[id].y-y);
      assert.ok(steps.every((id,i) => !i || distance(id) < distance(steps[i-1])));
      assert.equal(unit.position,steps.at(-1));
      assert.equal(unit.actions,0);
      assert.ok(steps.every((id,i) => !tiles[id].object && (!i || inReach(steps[i-1],id))));
    }
    b.endTurn();
    while (b.active.enemy) b.endTurn();
    b.checkAmbush(tileAt(x,y).id);
    assert.deepEqual(b.pendingAmbushes,[]);
  }
  assert.deepEqual(b.revealed,[0,2,1]);
  assert.equal(b.units.length,21);
});

test('an intermediate step triggers an ambush once and avoids occupied spawn tiles', () => {
  const b = new Battle();
  b.units[1].position = tileAt(21,16).id;
  b.position = tileAt(24,22).id;
  b.beginTurn();
  b.select(tileAt(26,22).id);
  assert.ok(b.chooseMovement(1));
  b.move();
  assert.deepEqual(b.revealed,[]);
  assert.deepEqual(b.pendingAmbushes,[1]);
  assert.equal(b.units.length,12);
  assert.equal(b.actions,2);
  b.select(tileAt(28,22).id);
  assert.ok(b.chooseMovement(1));
  b.move();
  assert.equal(b.units.length,12);
  assert.equal(b.position,tileAt(28,22).id);
  assert.ok(b.rest());
  assert.equal(b.units.length,12);
  b.endTurn();
  assert.deepEqual(b.revealed,[1]);
  assert.equal(b.units.at(-2).position,tileAt(27,19).id);
  assert.equal(b.active.name,'Raul');
  assert.equal(b.canUndo,false);
  assert.equal(new Set(b.living.map(u=>u.position)).size,15);
  assert.ok(b.living.every(u=>!tiles[u.position].object));
});

test('taking a pack, striking and moving use three actions', () => {
  const b = new Battle(1);
  b.position = packId;
  const enemy = b.units[3];
  enemy.position = packId + 1;
  b.beginTurn();
  b.select(enemy.position);
  b.strike();
  assert.ok(b.pickUp());
  assert.ok(!b.strike());
  assert.ok(!b.actionsComplete);
  b.select(packId-1);
  assert.ok(b.move());
  assert.equal(b.hasPack,true);
  assert.equal(b.actions,0);
});

test('a bonus approach stops adjacent, grants no strike and preserves the normal enemy phase', () => {
  const b = new Battle(1);
  b.position = tileAt(11,19).id;
  b.beginTurn();
  const survivor = b.active;
  b.checkAmbush(b.position);
  const rush = b.endTurn({pauseForAmbush:true});
  assert.equal(rush[1].steps.length,1);
  assert.equal(survivor.hp,100);
  assert.equal(b.active,survivor);
  assert.equal(b.actions,0);
  for (let i=0;i<4;i++) b.endTurn();
  assert.equal(b.active,rush[0].unit);
  assert.equal(b.turn,1);
  assert.equal(b.actions,2);
  assert.equal(b.pursue().length,2);
  b.endTurn();
  assert.equal(b.active,rush[1].unit);
  assert.ok(b.targets.includes(survivor));
});

test('undo retracts only the triggers from the reversed move',()=>{
  const b = new Battle(1);
  b.position = tileAt(24,22).id;
  b.beginTurn();
  const cross = () => { b.select(tileAt(26,22).id); b.move(); };
  cross();
  assert.deepEqual(b.pendingAmbushes,[1]);
  b.undo();
  assert.deepEqual(b.pendingAmbushes,[]);
  cross();
  b.select(tileAt(24,22).id);
  b.move();
  assert.deepEqual(b.pendingAmbushes,[1]);
  b.undo();
  assert.deepEqual(b.pendingAmbushes,[1]);
  b.endTurn();
  assert.equal(b.units.length,7);
  assert.deepEqual(b.revealed,[1]);
});
