import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, hordeLine } from '../src/core/meadow-ridge.js';
import { rearHorde, yellowPackHorde, exitHorde } from '../src/core/meadow-traps.js';
import { Battle, tileAt, tiles, packId, bonusPackId } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';

const camera = {zoomLevel:2,panX:0,panY:0};
const reload = b=>restoreSave(JSON.parse(JSON.stringify(createSave(b,camera))),4).battle;
function finishRound(b) {
  const turn=b.turn;
  let limit=500;
  while (b.turn===turn && !b.outcome) {
    assert.ok(--limit>0);
    b.endTurn();
  }
}

test('the base map owns both packs and each overlay supplies its own legal cloud sites',()=>{
  const b=new Battle();
  assert.equal(layout.join('').includes('A'),false);
  assert.equal(layout.join('')[packId],'P');
  assert.equal(layout.join('')[bonusPackId],'B');
  for (const [key,grid] of Object.entries({rear:rearHorde,pack:yellowPackHorde,exit:exitHorde})) {
    assert.equal(grid.length,layout.length);
    assert.ok(grid.every(row=>row.length===layout[0].length && /^[.#^?]+$/.test(row)));
    const marks=tiles.filter(t=>grid[t.y][t.x]==='?');
    assert.ok(marks.every(t=>!t.object));
    assert.deepEqual(b.mission.traps[key],marks.map(t=>t.id));
  }
});

test('round two warns once, then the free rear sites spawn alerted walkers with normal AP',()=>{
  const b=new Battle();
  const roster=b.units.length;
  assert.deepEqual(b.warnings,[]);
  finishRound(b);
  assert.equal(b.turn,2);
  assert.deepEqual(b.cues,[hordeLine]);
  assert.equal(b.units.length,roster);
  const sites=b.warnings;
  assert.deepEqual(sites,b.mission.traps.rear);
  b.position=sites[0];
  while (!b.emerging.length && b.turn===2) b.endTurn();
  assert.deepEqual(b.arrivals,sites.slice(1));
  assert.equal(b.active,b.units[roster]);
  assert.equal(b.actions,2);
  assert.ok(b.emerging.every(u=>u.alerted));
  assert.equal(b.units[3+26].name,'Zombie Ana2');
  assert.equal(b.units[3+27].name,'Zombie Bob2');
  assert.equal(b.warnings.length,0);
  finishRound(b);
  b.position=tileAt(2,22).id;
  finishRound(b);
  assert.deepEqual(b.arrivals,sites.slice(1));
  assert.equal(b.cues.length,1);
});

test('blue pack is safe, yellow pickup triggers clouds, crossing the exit radius can be undone independently',()=>{
  let b=new Battle();
  b.position=bonusPackId;
  b.beginTurn();
  assert.ok(b.pickUp());
  assert.deepEqual(b.warnings,[]);
  b.position=packId;
  b.beginTurn();
  assert.deepEqual(b.warnings,[]);
  assert.ok(b.pickUp());
  assert.deepEqual(b.warnings,b.mission.traps.pack);
  b.endTurn();
  b=reload(b);
  assert.ok(b.hasPack && b.hasBonusPack);
  b.position=tileAt(54,21).id;
  b.beginTurn();
  b.select(tileAt(54,20).id);
  assert.deepEqual(b.warnings,b.mission.traps.pack);
  assert.ok(b.move());
  assert.deepEqual(b.pendingTraps,['pack','exit']);
  b.undo();
  assert.deepEqual(b.pendingTraps,['pack']);
  b.select(tileAt(54,19).id);
  assert.ok(b.move());
  b.endTurn();
  b=reload(b);
  const sites=b.warnings;
  assert.deepEqual(sites,[...b.mission.traps.pack,...b.mission.traps.exit]);
  finishRound(b);
  assert.deepEqual(b.arrivals,sites);
  assert.deepEqual(b.warnings,b.mission.traps.rear);
  finishRound(b);
  assert.deepEqual(b.revealed,['pack','exit','rear']);
  assert.equal(new Set(b.units.map(u=>u.name)).size,b.units.length);
  assert.equal(b.units[3+52].name,'Zombie Ana3');
  assert.equal(reload(b).units.length,b.units.length);
});

test('old trio saves retain walkers, normalize numeric names and skip the past rear event',()=>{
  const b=new Battle(30);
  const data=createSave(b,camera);
  delete data.pendingTraps;
  delete data.arrivals;
  data.turn=4;
  data.revealed=[1];
  data.units[29].name='Zombie 27';
  const restored=restoreSave(data,4).battle;
  assert.equal(restored.units[29].name,'Zombie Ana2');
  assert.equal(restored.zombieCount,27);
  assert.deepEqual(restored.revealed,['rear']);
  assert.equal(reload(restored).units.length,33);
});
