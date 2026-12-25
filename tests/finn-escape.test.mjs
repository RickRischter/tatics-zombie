import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';

import { createEscapeMission, escape } from '../src/core/missions.js';

// Replay the documented tutorial scenarios even while the live level is being edited.
const live = {...escape};
const reference = createEscapeMission([
  'Zgggg?gggggg',
  'Zggggggggggg',
  'Z..........E',
  'Z........???',
  'ZF..........',
  'Z....?...???',
  'Zggggggggggg',
  'Zgggg?g?g?g?',
]);
before(() => Object.assign(escape,reference));
after(() => Object.assign(escape,live));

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

test('a walker behind a full cordon stays put even with open space on both sides', () => {
  const b = Battle.escape();
  const positions = [[5,4], [2,4], [3,4], [4,4], [6,4], [5,3], [5,5], [0,0], [0,1]];
  positions.forEach(([x,y],i) => b.units[i].position = b.tileAt(x,y).id);
  b.endTurn();
  assert.ok(b.routes.has(b.tileAt(2,3).id) && b.routes.has(b.tileAt(2,5).id));
  assert.equal(b.pursue(), undefined);
  assert.equal(b.position, b.tileAt(2,4).id);
  assert.ok(b.actionsComplete);
  assert.deepEqual(b.deferred,[{unit:b.active,actions:2}]);
});

test('safe route gets one enemy phase, then can win by two walks or one run',()=>{
  const b = Battle.escape();
  b.select(31);
  assert.deepEqual(b.movement.segments,[3,3,2]);
  b.move();
  assert.equal(b.active.stamina,95);
  b.endTurn();
  const order = playEnemies(b);
  assert.deepEqual(order.slice(0,20),b.units.slice(1).map(u=>u.name));
  assert.deepEqual(order.slice(20),['Zombie Rex']);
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
    const spent = new Map();
    while (b.active.enemy && !b.outcome) {
      b = reload(b);
      if (b.actionsComplete) b.endTurn();
      else {
        const before = b.actions;
        act(b);
        const used = b.deferred.some(entry=>entry.unit === b.active) ? 0 : before-b.actions;
        spent.set(b.active.name,(spent.get(b.active.name) ?? 0)+used);
      }
    }
    assert.equal(spent.size,20);
    assert.ok([...spent.values()].every(count => count <= 2));
    assert.deepEqual([b.turn,b.active.hp,b.active.stamina,b.adjacent.length,b.routes.size],[2,hp,45,3,0]);
    b.endTurn();
    playEnemies(b);
    assert.equal(b.outcome,'Defeat');
  }
});

test('an occupied warning expires for good, including across saves and later rounds',()=>{
  let b = Battle.escape();
  const site = b.tileAt(5,5).id;
  const sites = [...b.warnings];
  assert.ok(sites.includes(site));
  b.select(site);
  assert.ok(b.move());
  b.undo();
  assert.deepEqual(b.warnings,sites);
  b.select(site);
  assert.ok(b.move());
  b.endTurn();
  while (b.active.enemy && !b.emerging.length && !b.outcome) {
    while (!b.actionsComplete && !b.outcome) act(b);
    b.endTurn();
  }
  assert.deepEqual(b.arrivals,sites.filter(id => id !== site));
  assert.deepEqual(b.warnings,[]);
  b = reload(b);
  assert.equal(b.emerging[0],b.active);
  assert.deepEqual(b.warnings,[]);
  playEnemies(b);
  const count = b.units.length;
  b = reload(b);
  b.select(b.tileAt(6,0).id);
  assert.ok(b.move());
  assert.deepEqual(b.warnings,[]);
  b.endTurn();
  playEnemies(b);
  assert.equal(b.turn,3);
  b = reload(b);
  assert.deepEqual(b.warnings,[]);
  assert.ok(!b.arrivals.includes(site));
  assert.equal(b.units.length,count);
});

test('even a wave with every site blocked is consumed once',()=>{
  const b = Battle.escape();
  const site = b.warnings[0];
  b.mission = {...b.mission, warnings:[site]};
  b.position = site;
  b.resolveWave();
  assert.deepEqual(b.warnings,[]);
  assert.deepEqual(b.arrivals,[]);
  b.position = b.mission.survivors[0].position;
  b.resolveWave();
  assert.deepEqual(b.arrivals,[]);
});
