import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';

const camera = { zoomLevel:2, panX:0, panY:0 };
const reload = b => restoreSave(JSON.parse(JSON.stringify(createSave(b,camera))),4).battle;

function formation(columns) {
  const b = new Battle(columns.length * 3);
  [12,...columns].forEach((x,i) => {
    for (let row=0; row<3; row++) b.units[i*3+row].position = b.tileAt(x,22+row).id;
  });
  while (!b.active.enemy) b.endTurn();
  return b;
}

function finishPhase(b) {
  const attempts = [];
  while (b.active.enemy) {
    assert.ok(attempts.length < 40, 'retry loop must terminate');
    attempts.push([b.active.name,b.actions]);
    while (!b.actionsComplete) {
      if (b.targets.length) {
        b.select(b.targets[0].position);
        assert.ok(b.strike());
      } else b.pursue();
    }
    b.endTurn();
  }
  assert.equal(b.turn,2);
  assert.equal(b.active,b.units[0]);
  assert.deepEqual(b.deferred,[]);
  assert.equal(b.retryPass,null);
  assert.deepEqual(b.units.slice(0,3).map(u=>u.yellow),[1,1,1]);
  return attempts;
}

for (const columns of [[5,6],[5,6,7]]) {
  test(columns.length + ' ranks advance from the front even when rear walkers activate first',()=>{
    const b = formation(columns);
    const attempts = finishPhase(b);
    assert.equal(attempts.length, columns.length === 2 ? 9 : 18);
    for (const [i,unit] of b.units.slice(3).entries()) {
      const x = columns[Math.floor(i/3)] + 2;
      assert.equal(unit.position,b.tileAt(x,22+i%3).id);
    }
  });
}

test('walkers that already stepped once resume with one action',()=>{
  const b = formation([5,7]);
  const attempts = finishPhase(b);
  assert.deepEqual(attempts.slice(6),b.units.slice(3,6).map(unit=>[unit.name,1]));
  assert.deepEqual(b.units.slice(3).map(unit=>b.tiles[unit.position].x),[7,7,7,9,9,9]);
});

test('a stationary front line stops retries after one unchanged pass',()=>{
  const b = formation([9,10,11]);
  const start = b.units.map(unit=>unit.position);
  const attempts = finishPhase(b);
  assert.equal(attempts.length,15);
  assert.deepEqual(b.units.map(unit=>unit.position),start);
  assert.deepEqual(b.units.slice(0,3).map(unit=>unit.stamina),[199,165,175]);
});

test('a counterattack opens a melee tile for a waiting walker to step in and strike',()=>{
  const b = formation([10,11]);
  for (const survivor of b.units.slice(0,3)) survivor.defense = 'counter';
  for (const blocker of b.units.slice(6)) blocker.hp = 20;
  finishPhase(b);
  assert.deepEqual(b.units.slice(6).map(u=>u.hp),[0,0,0]);
  assert.deepEqual(b.units.slice(3,6).map(u=>u.hp),[20,20,20]);
  assert.deepEqual(b.units.slice(3,6).map(u=>b.tiles[u.position].x),[11,11,11]);
});

test('an interrupted queue resumes in order with no extra actions or spawns',()=>{
  let b = Battle.escape();
  b.turn = 2;
  b.waveTurn = 1;
  b.units.slice(4).forEach(unit => unit.hp = 0);
  [10,1,3,4].forEach((x,i) => b.units[i].position = b.tileAt(x,4).id);
  b.endTurn();
  const attempts = [];
  while (b.active.enemy) {
    assert.ok(attempts.length < 10);
    attempts.push([b.active.name,b.actions]);
    while (!b.actionsComplete) {
      b.pursue();
      b = reload(b);
    }
    b.endTurn();
    b = reload(b);
  }
  assert.deepEqual(attempts,[
    ['Zombie Ana',2],['Zombie Bob',2],['Zombie Carl',2],
    ['Zombie Ana',1],['Zombie Bob',2],['Zombie Ana',1],
  ]);
  assert.deepEqual(b.living.map(u=>b.tiles[u.position].x),[10,3,5,6]);
  assert.equal(b.turn,3);
  assert.equal(b.arrivals.length,0);
});

test('the live escape layout supports a complete opening wave and saved turn',()=>{
  const b = Battle.escape();
  const {width,rows,tiles} = b.mission;
  assert.equal(tiles.length,width*rows);
  assert.ok(tiles.every((tile,i)=>tile.id===i));
  assert.ok(tiles.some(t=>t.exit));
  const site = b.warnings.find(id=>b.routes.has(id));
  if (site != null) {
    b.select(site);
    assert.ok(b.move());
  }
  b.endTurn();
  let attempts = 0;
  while (b.active.enemy && !b.outcome) {
    assert.ok(++attempts <= tiles.length ** 2);
    while (!b.actionsComplete && !b.outcome) {
      if (b.targets.length) {
        b.select(b.targets[0].position);
        assert.ok(b.strike());
      } else b.pursue();
    }
    b.endTurn();
  }
  if (!b.outcome) {
    assert.equal(b.turn,2);
    assert.deepEqual(reload(b).warnings,[]);
    assert.ok(!b.arrivals.includes(site));
  }
});
