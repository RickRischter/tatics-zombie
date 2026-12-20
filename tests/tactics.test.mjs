import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, routesFrom, tiles, start, squad, stride } from '../tactics.js';

const playable = tiles.filter(t => !t.object);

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
  const battle = new Battle();
  const destination = battle.routes.keys().next().value;
  battle.select(squad[2].position);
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

test('zombies pursue without crossing occupied tiles or hurting players', () => {
  const battle = new Battle();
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
