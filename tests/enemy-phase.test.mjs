import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/core/tactics.js';
import { resolveEnemyPhase, snapshotBattle, applySnapshot, batchEvents, preparePlayback, remotePath } from '../src/core/enemy-phase.js';
import { missions } from '../src/core/missions.js';
import { createSave, restoreSave } from '../src/core/save.js';

const begin = b => {
  while (!b.active.enemy && !b.outcome) b.endTurn();
  return b;
};

function sequential(b) {
  const events = [];
  let attempts=0;
  while (b.active.enemy && !b.outcome) {
    assert.ok(++attempts<5000);
    if (b.cues.length) {events.push('cue'); b.cues=[];}
    if (b.emerging.length) {events.push('wave'); b.emerging=[];}
    if (b.actionsComplete) {b.endTurn();continue;}
    if (b.targets.length) {
      b.select(b.targets[0].position);
      events.push(['attack',b.active.name,b.forecast.target.name]);
      assert.ok(b.strike());
    } else {
      const steps = b.pursue();
      if (steps) {
        const remote=remotePath(b.tiles,steps,b.living.filter(u=>!u.enemy));
        for (let i=1;i<steps.length;i++) events.push(['move',b.active.name,steps[i-1],steps[i],remote]);
      }
      else b.endTurn();
    }
  }
  return events;
}

function verify(b) {
  const start=snapshotBattle(b), existing=b.units.slice();
  const expected=Object.create(Battle.prototype);
  Object.assign(expected,{mission:b.mission,tiles:b.tiles,tileAt:b.tileAt,units:[]});
  applySnapshot(expected,start);
  const reference=sequential(expected);
  const phase=resolveEnemyPhase(b);
  assert.deepEqual(snapshotBattle(b),start,'headless simulation must not mutate displayed state');
  assert.deepEqual(phase.final,snapshotBattle(expected));
  const actual=[];
  for (const event of phase.events) {
    if (event.kind==='walk') {
      const used=new Set();
      const positions=new Map(b.units.map(u=>[u.name,u.position]));
      for (const move of event.moves) {
        for (const id of move.steps) {assert.ok(!used.has(id),'batch paths must be disjoint');used.add(id);}
        assert.equal(positions.get(move.actor),move.steps[0],'walk must start at the presented position');
        positions.set(move.actor,move.steps.at(-1));
        for(let i=1;i<move.steps.length;i++) actual.push(['move',move.actor,move.steps[i-1],move.steps[i],event.remote]);
      }
      applySnapshot(b,event.after);
      for (const unit of b.units) assert.equal(unit.position,positions.get(unit.name),'unplayed units cannot teleport');
    } else {
      applySnapshot(b,event.before);
      if (event.kind==='attack') {
        assert.equal(b.active.name,event.actor);
        assert.equal(b.forecast.target.name,event.hit.target);
        assert.equal(b.forecast.damage,event.hit.damage);
        actual.push(['attack',event.actor,event.hit.target]);
        applySnapshot(b,event.after);
      } else actual.push(event.kind);
    }
    assert.equal(new Set(b.living.map(u=>u.position)).size,b.living.length);
    assert.equal(b.active,b.units.find(u=>u.name===b.active.name));
  }
  applySnapshot(b,phase.final);
  // All logical actions are presented once; only independent remote walks
  // may overtake one another. Preserve every shared-tile, same-unit or
  // non-movement/near-movement dependency.
  const occurrences=new Map();
  actual.forEach((event,i)=>{
    const key=JSON.stringify(event);
    if (!occurrences.has(key)) occurrences.set(key,[]);
    occurrences.get(key).push(i);
  });
  const order=reference.map(event=>occurrences.get(JSON.stringify(event))?.shift());
  assert.equal(actual.length,reference.length);
  assert.ok(order.every(Number.isInteger));
  const independent=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&
    a[0]==='move'&&b[0]==='move'&&a[4]&&b[4]&&a[1]!==b[1]&&
    ![a[2],a[3]].some(id=>id===b[2]||id===b[3]);
  for(let i=0;i<reference.length;i++) for(let j=i+1;j<reference.length;j++) {
    if(!independent(reference[i],reference[j])) assert.ok(order[i]<order[j],'causal order must be preserved');
  }
  assert.deepEqual(snapshotBattle(b),snapshotBattle(expected));
  existing.forEach((u,i)=>assert.equal(b.units[i],u,'presented identities remain stable'));
  return phase;
}

test('radius is Euclidean, inclusive, and checked on the entire path against every survivor',()=>{
  const b = new Battle();
  const id=(x,y)=>b.tileAt(x,y).id;
  const humans=[{position:id(15,15)},{position:id(35,15)}];
  assert.equal(remotePath(b.tiles,[id(19,15)],humans),false);
  assert.equal(remotePath(b.tiles,[id(18,18)],humans),true);
  assert.equal(remotePath(b.tiles,[id(20,15),id(19,15)],humans),false);
  assert.equal(remotePath(b.tiles,[id(35,19)],humans),false);
});

test('greedy batches merge consecutive paths, keep conflicts pending, and flush for near moves or attacks',()=>{
  const move=(actor,steps,remote=true)=>({kind:'move',actor,steps,remote,after:actor});
  const events=[move('A',[1,2]),move('A',[2,3]),move('B',[4,5]),move('C',[6,1]),
    move('D',[7,8],false),{kind:'attack'},move('E',[10,11]),{kind:'wave'},move('F',[12,13])];
  const batches=batchEvents(events);
  assert.deepEqual(batches.map(e=>e.kind==='walk'?e.moves.map(m=>m.actor):e.kind),
    [['A','B'],['C'],['D'],'attack',['E'],'wave',['F']]);
  assert.deepEqual(batches[0].moves[0].steps,[1,2,3]);
  assert.deepEqual(events[0].steps,[1,2],'source paths must remain immutable');
});

test('a conflicting walker is skipped, not a batch terminator; later dependent paths wait',()=>{
  const move=(actor,steps)=>({kind:'move',actor,steps,remote:true,after:actor});
  const groups=batchEvents([move('A',[1,2]),move('B',[3,1]),move('C',[5,6]),move('D',[7,3])]);
  assert.deepEqual(groups.map(e=>e.moves.map(m=>m.actor)),[['A','C'],['B'],['D']]);
});

test('presentation of a non-consecutive batch cannot teleport a skipped walker',()=>{
  const initial={units:[{name:'A',position:1,facing:1},{name:'B',position:3,facing:-1},
    {name:'C',position:5,facing:1}]};
  let current=structuredClone(initial);
  const move=(actor,steps)=>{
    const unit=current.units.find(u=>u.name===actor);
    unit.position=steps.at(-1);
    return {kind:'move',actor,steps,remote:true,after:structuredClone(current)};
  };
  const events=[move('A',[1,2]),move('B',[3,1]),move('C',[5,6])];
  const groups=preparePlayback(batchEvents(events),initial);
  assert.deepEqual(groups[0].moves.map(m=>m.actor),['A','C']);
  assert.deepEqual(groups[0].after.units.map(u=>u.position),[2,3,6]);
  assert.deepEqual(groups[1].after.units.map(u=>u.position),[2,1,6]);
  assert.deepEqual(events[2].after.units.map(u=>u.position),[2,1,6]);
});

test('distant alerted horde walks in batches without changing turn order or results',()=>{
  const b=new Battle(50,()=>.63);
  for(const u of b.units) if(u.enemy) u.alerted=true;
  const phase=verify(begin(b));
  assert.ok(phase.events.some(e=>e.kind==='walk'&&e.moves.length>1));
  assert.equal(b.turn,2);
  assert.equal(b.active,b.units[0]);
});

test('near blocked walkers retry and counterattack casualties free tiles exactly as before',()=>{
  const b=new Battle(6);
  [12,10,11].forEach((x,i)=>{
    for(let row=0;row<3;row++) b.units[i*3+row].position=b.tileAt(x,22+row).id;
  });
  for(const u of b.units.slice(0,3)) u.defense='counter';
  for(const u of b.units.slice(6)) u.hp=20;
  const phase=verify(begin(b));
  assert.ok(phase.events.some(e=>e.kind==='attack'&&e.hit.defense.counter));
  assert.ok(phase.events.filter(e=>e.kind==='walk').every(e=>e.moves.length===1));
});

test('all three Meadow waves spawn and act in chronological order',()=>{
  const b=new Battle();
  b.turn=2; b.pendingTraps=['rear','pack','exit'];
  const phase=verify(begin(b));
  const wave=phase.events.find(e=>e.kind==='wave');
  assert.ok(wave);
  assert.ok(b.arrivals.length>80);
  assert.equal(b.pendingTraps.length,0);
  assert.ok(phase.events.some(e=>e.kind==='walk'&&e.moves.length>1));
  const ids=b.units.filter(u=>u.enemy).map(u=>u.label);
  assert.equal(ids[25],'Z');assert.equal(ids[26],'A2');
  assert.equal(new Set(ids).size,ids.length);
  if(!b.outcome) {
    const restored=restoreSave(createSave(b,{zoomLevel:2,panX:0,panY:0}),4).battle;
    assert.deepEqual(restored.units.filter(u=>u.enemy).map(u=>u.label),ids);
  }
});

for (const mission of missions.filter(m=>m.waveMission)) {
  test('precomputed phase matches the existing rules in '+mission.name,()=>{
    const b=new Battle(undefined,()=>.5,mission);
    verify(begin(b));
  });
}

test('defeat stops the plan and does not advance the next round',()=>{
  const b=new Battle(1);
  b.units[1].hp=b.units[2].hp=0;
  b.units[0].position=b.tileAt(12,22).id;
  b.units[0].hp=5;b.units[0].stamina=0;b.units[0].defense='none';
  b.units[3].position=b.tileAt(11,22).id;
  // Prevent unused AP from replenishing stamina.
  b.units[0].actions=0;
  verify(begin(b));
  assert.equal(b.outcome,'Defeat');
  assert.equal(b.turn,1);
});
