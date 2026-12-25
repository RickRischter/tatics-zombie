import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/core/tactics.js';
import {missions,raul,lia,nextTutorial} from '../src/core/missions.js';
import {createSave,restoreSave} from '../src/core/save.js';

const start=(mission=raul)=>new Battle(undefined,Math.random,mission);
const reload=b=>restoreSave(JSON.parse(JSON.stringify(createSave(b,{zoomLevel:3,panX:0,panY:0}))),4).battle;
const hall=x=>raul.tileAt(x,3).id;
function strike(b,key) {
  b.select(b.targets[0].position);
  if(key) assert.ok(b.chooseAttack(key));
  return b.strike();
}
function enemyPhase(b) {
  const attacks=[];
  b.endTurn();
  while(b.active.enemy && !b.outcome) {
    while(!b.actionsComplete && !b.outcome) {
      if(b.targets.length) attacks.push(strike(b));
      else b.pursue();
    }
    b.endTurn();
  }
  return attacks;
}
function duel() {
  const b=start();
  b.units[3].hp=b.units[2].hp=0;
  b.units[1].position=hall(4);
  b.position=hall(3);
  b.beginTurn();
  return b;
}

test('title order, fixed hallway, delayed trigger, no entry or preview trigger',()=>{
  assert.deepEqual(missions.map(m=>m.survivors[0].name),['Finn','Raul','Lia','Finn']);
  const b=start();
  assert.deepEqual([raul.width,raul.rows,raul.tiles.filter(t=>!t.object).length],[14,7,50]);
  assert.deepEqual(b.units.map(u=>u.position),[0,2,3,4].map(hall));
  assert.equal(b.active.stamina,190);
  assert.deepEqual(b.warnings,[]);
  b.select(hall(1)); b.move(); b.undo();
  assert.equal(b.waveState,'hidden');
  b.select(hall(1)); b.move();
  b.select(b.units[1].position);
  assert.ok(b.forecast.valid);
  assert.equal(b.waveState,'hidden');
  strike(b,'precise');
  assert.deepEqual(b.warnings,raul.warnings);
  enemyPhase(b);
  assert.equal(reload(b).waveState,'warned');
  enemyPhase(b);
  assert.deepEqual(b.arrivals,raul.warnings);
});

test('the third walker alone cannot alert the room',()=>{
  const b=start();
  b.position=hall(5);
  b.beginTurn();
  strike(b,'normal');
  assert.equal(b.units[3].hp,10);
  assert.equal(b.waveState,'hidden');
});

test('legacy saves with a dead first walker still get a full warning',()=>{
  const b=start();
  b.units[1].hp=0;
  const data=createSave(b,{zoomLevel:3,panX:0,panY:0});
  data.wave.triggerId='hall_3';
  const loaded=restoreSave(data,4).battle;
  assert.equal(loaded.eligibleTurn,2);
  assert.deepEqual(reload(loaded).warnings,raul.warnings);
});

test('lethal, nonlethal and damage-free pushes warn once on the fixed actor',()=>{
  for(const key of ['precise','normal','shove','strong']) {
    const b=duel();
    strike(b,key);
    assert.equal(b.eligibleTurn,2);
    assert.equal(b.warnings.length,3);
    if(key==='normal') strike(b,'weak');
    assert.equal(b.cues.length,1);
  }
  const b=duel();
  b.units[1].position=hall(0); b.position=hall(1); b.beginTurn();
  b.select(hall(0));
  assert.ok(!b.chooseAttack('strong'));
  assert.equal(b.waveState,'hidden');
});

test('counter and two-walker shove count even if hall_1 is the secondary target',()=>{
  const b=duel();
  b.setDefense('counter');
  enemyPhase(b);
  assert.equal(b.units[1].hp,0);
  assert.equal(b.eligibleTurn,2);
  const c=start();
  c.units[3].hp=0; c.position=hall(4); c.beginTurn();
  strike(c,'strong');
  assert.equal(c.units[1].position,hall(1));
  assert.equal(c.eligibleTurn,2);
});

test('last AP of T2 warns through T3 and all remaining sites resolve only once',()=>{
  let b=duel();
  b.turn=2; b.active.actions=1;
  strike(b,'precise');
  enemyPhase(b);
  b=reload(b);
  assert.deepEqual([b.turn,b.eligibleTurn,b.units.length,b.warnings.length],[3,3,4,3]);
  b.position=raul.warnings[1]; b.beginTurn();
  b.endTurn();
  assert.equal(b.emerging.length,2);
  b=reload(b);
  assert.equal(b.emerging[0],b.active);
  assert.deepEqual(b.arrivals,[raul.warnings[0],raul.warnings[2]]);
  while(b.active.enemy) b.endTurn();
  assert.deepEqual(reload(b).warnings,[]);
  enemyPhase(b);
  assert.equal(b.units.length,6);
});

for (const x of [3,7,8]) test('room wave against Raul at x='+x,()=>{
  const b=duel();
  strike(b,'precise');
  b.turn=2; b.position=hall(x); b.beginTurn();
  const hits=enemyPhase(b);
  assert.equal(hits.length,0);
  assert.deepEqual(raul.warnings,raul.tiles.filter(t=>t.mark==='?').map(t=>t.id));
  assert.deepEqual(b.arrivals,raul.warnings);
  assert.deepEqual(b.units.slice(4).map(unit=>unit.position),
    [[8,2],[9,3],[8,4]].map(([i,j])=>raul.tileAt(i,j).id));
  assert.equal(b.turn,3);
});

test('Lia can turn into the side aisle with exactly 50 ST, or miss the opening',()=>{
  for(const key of ['weak','shove','strong']) {
    const b=reload(start(lia));
    assert.equal(b.warnings.length,2);
    assert.equal(b.active.stamina,50);
    strike(b,key);
    const turn=lia.tileAt(4,5).id;
    if(key!=='strong') {
      assert.ok(!b.routes.has(turn));
      enemyPhase(b);
      assert.equal(b.arrivals.length,2);
      continue;
    }
    b.select(turn); assert.ok(b.chooseMovement(1)); b.move();
    b.select(lia.tileAt(4,4).id); b.move();
    assert.deepEqual([b.position,b.actions,b.active.stamina,b.turn],[lia.tileAt(4,4).id,0,0,1]);
  }
});

for (const mission of missions.filter(m=>m.waveMission)) {
  test(mission.name + ' resumes a partially spent survivor turn without refreshing AP or stamina',()=>{
    const b=start(mission);
    const id=[...b.routes].find(([,path])=>path.length===1)[0];
    b.select(id);
    assert.ok(b.move());
    assert.equal(b.actions,2);
    const loaded=reload(b);
    assert.equal(loaded.mission,mission);
    assert.deepEqual([loaded.position,loaded.actions,loaded.active.stamina],[id,2,b.active.stamina]);
    assert.deepEqual(loaded.routes,b.routes);
    const invalid=createSave(b,{zoomLevel:3,panX:0,panY:0});
    invalid.wave.actions=4;
    assert.throws(()=>restoreSave(invalid,4));
  });
}

test('saving immediately after the Raul trigger preserves the full warning and spent attack',()=>{
  const b=duel();
  strike(b,'normal');
  const loaded=reload(b);
  assert.equal(loaded.actions,2);
  assert.equal(loaded.active.stamina,145);
  assert.equal(loaded.units[1].hp,10);
  assert.equal(loaded.eligibleTurn,2);
  assert.deepEqual(loaded.warnings,raul.warnings);
  strike(loaded,'weak');
  assert.ok(loaded.rest());
  const done=reload(loaded);
  assert.ok(done.actionsComplete);
  enemyPhase(done);
  assert.equal(done.turn,2);
  assert.deepEqual(done.warnings,raul.warnings);
});

test('legacy Raul arrivals migrate without moving walkers or replaying the wave',()=>{
  const b=duel();
  strike(b,'precise');
  b.turn=2;
  enemyPhase(b);
  const data=createSave(b,{zoomLevel:3,panX:0,panY:0});
  data.wave.arrivals=[22,52,78];
  const loaded=restoreSave(data,4).battle;
  assert.deepEqual(loaded.arrivals,raul.warnings);
  assert.deepEqual(loaded.warnings,[]);
  assert.deepEqual(loaded.units.map(u=>u.position),b.units.map(u=>u.position));
});

test('tutorial victories rotate from any start and skip completed missions', () => {
  const [finn,,,ridge] = missions;
  for (const order of [[finn,raul,lia],[raul,lia,finn],[lia,finn,raul]]) {
    const done = new Set();
    let current = order[0];
    for (const expected of [...order.slice(1),ridge]) {
      done.add(current.id);
      current = nextTutorial(current,done);
      assert.equal(current.id,expected.id);
    }
    assert.equal(nextTutorial(current,done),null);
  }
  assert.equal(nextTutorial(finn,new Set([raul.id])).id,lia.id);
});
