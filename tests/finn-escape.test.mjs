import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';

const camera = {zoomLevel:2, panX:0, panY:0};
const reload = battle => restoreSave(JSON.parse(JSON.stringify(createSave(battle,camera))),4).battle;

function act(battle) {
  const target = battle.targets[0];
  if (target) {
    battle.select(target.position);
    assert.ok(battle.strike());
  } else battle.pursue();
  assert.equal(new Set(battle.living.map(u=>u.position)).size,battle.living.length);
}

function playEnemies(battle) {
  const order = [];
  while (battle.active.enemy && !battle.outcome) {
    order.push(battle.active.name);
    while (!battle.actionsComplete && !battle.outcome) act(battle);
    battle.endTurn();
  }
  return order;
}

test('opening board uses road and grass rows, one exit and fixed warning sites',()=>{
  const b = Battle.escape();
  assert.deepEqual([b.tiles.length,b.position,b.active.stamina,b.actions],[96,49,200,3]);
  assert.deepEqual(b.units.slice(1).map(u=>u.position),[0,12,24,36,48,60,72,84]);
  assert.deepEqual(b.warnings,[5,45,46,47,65,69,70,71,89,91,93,95]);
  assert.deepEqual(b.tiles.filter(t=>t.exit).map(t=>t.id),[35]);
  for (const t of b.tiles) {
    assert.equal(t.dirt,t.y>=2 && t.y<=5);
    assert.ok(!t.object);
  }
  assert.equal(b.tileAt(12,0),undefined);
  assert.equal(b.tileAt(-1,1),undefined);
  assert.equal(b.tileAt(0,8),undefined);
  assert.equal(b.canPickUp,false);
  assert.ok(!b.routes.has(35));
});

test('safe route gets one enemy phase, then can win by two walks or one run',()=>{
  const b = Battle.escape();
  b.select(31);
  assert.deepEqual(b.movement.segments,[3,3,2]);
  b.move();
  assert.equal(b.active.stamina,95);
  b.endTurn();
  const order = playEnemies(b);
  assert.deepEqual(order,b.units.slice(1).map(u=>u.name));
  assert.equal(order.length,20);
  assert.deepEqual([b.active.hp,b.active.stamina,b.turn,b.actions],[100,140,2,3]);
  assert.deepEqual(b.routes.get(35),[32,33,34,35]);
  for (const [actions,cost] of [[2,30],[1,90]]) {
    const next = reload(b);
    next.select(35);
    assert.ok(next.chooseMovement(actions));
    next.move();
    assert.equal(next.active.stamina,140-cost);
    assert.equal(next.outcome,'Victory');
    next.endTurn();
    assert.equal(next.turn,2);
  }
});

test('edge sprint gets trapped and interrupted actions resume exactly once',()=>{
  for (const [split,hp] of [['4+3+3',50],['4+4+2',30]]) {
    let b = Battle.escape();
    b.select(59);
    assert.ok(b.chooseMovement(3,split));
    b.move();
    b.endTurn();
    let steps = 0;
    while (b.active.enemy && !b.outcome) {
      b = reload(b);
      if (b.actionsComplete) b.endTurn();
      else {
        act(b);
        steps++;
      }
    }
    assert.equal(steps,40);
    assert.deepEqual([b.turn,b.active.hp,b.active.stamina,b.adjacent.length,b.routes.size],[2,hp,45,3,0]);
    b.endTurn();
    playEnemies(b);
    assert.equal(b.outcome,'Defeat');
  }
});

test('occupied warning survives undo and save, then resolves on its own tile',()=>{
  let b = Battle.escape();
  b.select(65);
  b.move();
  b.undo();
  assert.equal(b.warnings.length,12);
  b.select(65);
  b.move();
  b.endTurn();
  playEnemies(b);
  b = reload(b);
  assert.deepEqual(b.warnings,[65]);
  b.select(3);
  assert.ok(b.move());
  b.endTurn();
  while (b.active.enemy && !b.emerging.length && !b.outcome) {
    while (!b.actionsComplete && !b.outcome) act(b);
    b.endTurn();
  }
  assert.equal(b.emerging.length,1);
  assert.equal(b.active.position,65);
  b = reload(b);
  assert.equal(b.emerging[0],b.active);
  assert.equal(playEnemies(b).length,1);
  assert.equal(b.turn,3);
  assert.deepEqual(b.warnings,[]);
  b.endTurn();
  while (b.active.enemy) b.endTurn();
  assert.equal(reload(b).units.length,21);
});
