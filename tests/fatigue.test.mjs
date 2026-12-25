import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, tileAt, tiles } from '../src/core/tactics.js';
import { capacity, moveCost, movementOptions, recover, reaction, sweatDrops } from '../src/core/fatigue.js';
import { canSave, createSave, restoreSave } from '../src/core/save.js';

const at = (x,y=23) => tileAt(x,y).id;
const camera = { zoomLevel:2, panX:0, panY:0 };
function arena(...points) {
  const b = new Battle(points.length || 1);
  b.revealed.push('rear'); // Keep the combat fixture independent of scheduled reinforcements.
  const [hero,raul,lia,...z] = b.units;
  hero.position = at(10);
  raul.position = at(1);
  lia.position = at(1,24);
  points.forEach(([x,y],i)=> { z[i].position = at(x,y); });
  b.beginTurn();
  return { b, hero, raul, lia, z };
}
function attack(b,target,key) {
  b.select(target.position);
  if (key) assert.ok(b.chooseAttack(key));
  const preview = b.forecast;
  const hit = b.strike();
  assert.ok(hit);
  assert.equal(hit.damage,preview.damage);
  assert.equal(target.hp,preview.after);
  return hit;
}
function firstEnemy(b) {
  for (let i=0;i<3;i++) b.endTurn();
  assert.ok(b.active.enemy);
}

test('movement uses the shared four-step table and keeps the cheapest split per AP budget',()=>{
  assert.deepEqual([1,2,3,4,5].map(moveCost),[5,15,45,90,Infinity]);
  const costs = [5,10,15,25,35,45,75,105,135,180,225,270];
  costs.forEach((cost,index)=>{
    const options = movementOptions(index+1,200,3);
    assert.equal(options[0].cost,cost);
    assert.equal(new Set(options.map(o=>o.count)).size,options.length);
    for (const o of options) {
      assert.equal(o.segments.reduce((a,b)=>a+b),index+1);
      assert.equal(o.available,o.cost<=200);
      assert.ok(o.segments.every(d=>d>=1 && d<=4));
    }
  });
  assert.deepEqual(movementOptions(10,200,3).map(o=>o.cost),[180]);
  assert.deepEqual(movementOptions(6,200,3).map(o=>[o.key,o.cost]),[['2+2+2',45],['3+3',90]]);
  assert.deepEqual(movementOptions(13,200,3),[]);
  for (const [stamina,...limits] of [[0,0,0,0],[5,1,1,1],[15,2,2,3],[45,3,4,6],
    [90,4,6,7],[135,4,7,9],[200,4,8,10]]) {
    for (const [index,max] of limits.entries()) {
      for (let d=1;d<=12;d++) {
        assert.equal(movementOptions(d,stamina,index+1).some(o=>o.available),d<=max);
      }
    }
  }
});

test('movement previews, actual orders, repeat confirmation and undo agree',()=>{
  for (const [d,ap,st,cost] of [[4,1,100,90],[5,2,100,60],[5,3,100,35],[9,3,140,135],[6,3,45,45]]) {
    const {b,hero}=arena([44,22]);
    hero.stamina=st;
    b.updateRoutes();
    assert.ok(!b.routes.has(at(20)));
    b.select(at(10+d));
    assert.ok(b.chooseMovement(ap));
    assert.equal(b.movement.cost,cost);
    assert.equal(b.move().length,d+1);
    assert.equal(b.move(),undefined);
    assert.equal(hero.stamina,st-cost);
    assert.equal(b.actions,3-ap);
    assert.ok(!canSave(b));
    b.undo();
    assert.equal(hero.stamina,st);
    assert.equal(b.actions,3);
    assert.ok(canSave(b));
  }
});

test('invalidated selections spend nothing, including a combined movement and precise attack',()=>{
  const {b,hero,z:[enemy]}=arena([14]);
  hero.stamina=100;
  assert.ok(b.planStrike(enemy));
  assert.ok(b.chooseMovement(1));
  assert.equal(b.chooseAttack('precise'),false);
  assert.ok(b.chooseMovement(2));
  assert.ok(b.chooseAttack('precise'));
  hero.stamina=94;
  assert.equal(b.forecast.valid,false);
  assert.equal(b.move(),undefined);
  assert.deepEqual([b.actions,b.position,hero.stamina,enemy.hp],[3,at(10),94,40]);
  hero.stamina=100;
  b.move();
  attack(b,enemy,'precise');
  assert.deepEqual([b.actions,b.position,hero.stamina,enemy.hp],[0,at(13),30,0]);
});

test('green recovery occurs once on the personal turn, yellow once per round, red stays fixed',()=>{
  const {b,hero,raul,lia}=arena([11],[9]);
  assert.deepEqual([hero.stamina,raul.stamina,lia.stamina],[200,190,200]);
  assert.deepEqual([hero.red,raul.red,lia.red],[0,10,0]);
  hero.stamina=raul.stamina=0;
  b.endTurn();
  assert.equal(raul.stamina,45);
  raul.actions=0; // Isolate start-of-turn recovery from passing with spare AP.
  b.endTurn();
  b.endTurn();
  b.endTurn();
  assert.equal(hero.stamina,0);
  b.endTurn();
  assert.equal(hero.stamina,45);
  assert.equal(raul.stamina,45);
  assert.equal(b.turn,2);
  assert.deepEqual([hero.yellow,raul.yellow,lia.yellow],[1,1,1]);
  assert.equal(capacity(raul),189);
  b.select(at(11));
  b.select(null);
  b.updateRoutes();
  const data = createSave(b,camera);
  const loaded = restoreSave(data,4).battle;
  assert.equal(loaded.active.stamina,45);
  assert.equal(loaded.active.yellow,1);
  b.endTurn();
  assert.equal(raul.stamina,90);
  Object.assign(hero,{yellow:140,stamina:20});
  recover(hero);
  assert.equal(hero.stamina,60);
});

test('manual and automatic rests respect current pressure, the cap and remaining actions',()=>{
  const {b,hero,z:[a,c]}=arena([11],[9]);
  hero.stamina=50;
  assert.equal(b.restRecovery,0);
  assert.equal(b.rest(),false);
  c.hp=0;
  assert.equal(b.restRecovery,5);
  attack(b,a,'shove');
  assert.equal(b.restRecovery,15);
  assert.ok(b.rest() && b.rest());
  assert.deepEqual([b.actions,hero.stamina],[0,70]);
  assert.ok(!b.rest());
  b.endTurn();
  assert.equal(hero.stamina,70);
  b.active.stamina=188;
  assert.equal(b.restRecovery,2);
  assert.equal(b.passRecovery,2);
  b.endTurn();
  assert.equal(b.units[1].stamina,190);
});

test('passing is equivalent to resting once per remaining action',()=>{
  for (const points of [[[30]],[[11]],[[11],[9]]]) {
    for (const actions of [0,1,2,3]) {
      const {b,hero}=arena(...points);
      Object.assign(hero,{actions,stamina:10});
      const expected = [15,5,0][b.adjacent.length] * actions;
      assert.equal(b.passRecovery,expected);
      b.endTurn();
      assert.equal(hero.stamina,10+expected);
      assert.equal(hero.actions,0);
    }
  }
});

test('movement stops follow the selected partition and only feasible options are offered',()=>{
  const {b,hero,z:[enemy]}=arena([30]);
  b.select(at(16));
  assert.deepEqual(b.movementStops,[at(12),at(14),at(16)]);
  assert.ok(b.chooseMovement(2));
  assert.deepEqual(b.movementStops,[at(13),at(16)]);
  assert.ok(b.chooseMovement(3));
  assert.deepEqual(b.movementStops,[at(12),at(14),at(16)]);
  hero.stamina=45;
  b.updateRoutes();
  b.select(at(16));
  assert.deepEqual(b.moveOptions.map(o=>o.count),[3]);
  assert.ok(!b.chooseMovement(2));
  enemy.position=at(14);
  hero.stamina=55;
  b.beginTurn();
  assert.ok(b.planStrike(enemy));
  assert.ok(b.chooseMovement(1));
  assert.deepEqual(b.attackOptions.map(a=>a.key),['shove']);
  assert.ok(b.chooseMovement(2));
  assert.deepEqual(b.attackOptions.map(a=>a.key),['weak','shove','strong']);
  assert.ok(b.chooseAttack('strong'));
  b.chooseMovement(2);
  assert.equal(b.attackKey,'strong');
  b.chooseMovement(1);
  assert.equal(b.attackKey,'shove');
  hero.stamina=9;
  enemy.position=at(11);
  b.beginTurn();
  assert.deepEqual(b.targets,[]);
  assert.equal(b.restRecovery,5);
  b.select(enemy.position);
  assert.equal(b.forecast,null);
  assert.deepEqual(b.movementStops,[]);
});

test('sweat records the end of a personal turn after resting and survives saves and reactions',()=>{
  assert.deepEqual([undefined,null,46,45,31,30,16,15,0].map(sweatDrops),[0,0,0,1,1,2,2,3,3]);
  const {b,hero}=arena([11]);
  hero.stamina=25;
  hero.actions=2;
  b.endTurn();
  assert.equal(hero.endStamina,35);
  const snapshot=createSave(b,camera);
  const loaded=restoreSave(snapshot,4).battle;
  const finn=loaded.units[0];
  assert.equal(finn.endStamina,35);
  loaded.endTurn();
  loaded.endTurn();
  attack(loaded,finn);
  assert.equal(finn.stamina,25);
  assert.equal(sweatDrops(finn.endStamina),1);
  loaded.endTurn();
  assert.equal(loaded.active,finn);
  assert.equal(sweatDrops(finn.endStamina),0);
  delete snapshot.units[0].endStamina;
  assert.equal(sweatDrops(restoreSave(snapshot,4).battle.units[0].endStamina),0);
});

test('three rests at zero yield 45 and next turn starts at 90',()=>{
  const {b,hero}=arena([30,22]);
  hero.stamina=0;
  b.updateRoutes();
  assert.equal(b.routes.size,0);
  for (let i=0;i<3;i++) assert.ok(b.rest());
  assert.equal(hero.stamina,45);
  for (let i=0;i<4;i++) b.endTurn();
  assert.equal(hero.stamina,90);
});

test('all five attacks respect minimum, cost, damage, action count and actual displacement',()=>{
  for (const [key,min,cost,damage,push] of [['precise',75,50,40,0],['normal',45,45,30,0],
    ['weak',30,30,10,0],['shove',10,10,0,1],['strong',30,30,0,2]]) {
    const {b,hero,z:[enemy]}=arena([11]);
    hero.stamina=min-1;
    b.select(enemy.position);
    assert.equal(b.chooseAttack(key),false);
    hero.stamina=min;
    const hit=attack(b,enemy,key);
    assert.equal(hit.damage,damage);
    assert.equal(enemy.position,at(11+push));
    assert.equal(b.strike(),undefined);
    assert.deepEqual([hero.stamina,enemy.hp,b.actions],[min-cost,40-damage,2]);
  }
});

test('push stops before units, terrain, and the edge, preserving listed damage',()=>{
  for (const [x,enemyX,blockerX,actual] of [[10,11,13,1],[6,5,20,0],[1,0,20,0]]) {
    const {b,hero,z:[a]}=arena([enemyX],[blockerX]);
    hero.position=at(x);
    b.beginTurn();
    if (actual) {
      const hit=attack(b,a,'strong');
      assert.equal(hit.attack.displacement.length,actual);
    } else {
      b.select(a.position);
      assert.ok(!b.chooseAttack('strong'));
      assert.ok(!b.chooseAttack('shove'));
      assert.deepEqual([hero.stamina,b.actions],[200,3]);
    }
    assert.equal(a.position,at(enemyX+actual));
    assert.ok(!tiles[a.position].object);
    assert.equal(a.hp,40);
  }
});

test('strong shove moves two aligned walkers together only if the rear tile is free',()=>{
  const {b,hero,raul,z:[a,c,d]}=arena([11],[12],[13]);
  b.select(a.position);
  assert.ok(!b.attackOptions.some(option=>option.push));
  d.hp=0;
  assert.ok(!b.chooseAttack('shove'));
  const hit=attack(b,a,'strong');
  assert.equal(hit.attack.second,c);
  assert.deepEqual([a.position,c.position,a.hp,c.hp],[at(12),at(13),40,40]);
  assert.deepEqual([hero.stamina,b.actions],[170,2]);
  raul.position=at(12);
  a.position=at(11);
  b.select(a.position);
  assert.ok(!b.attackOptions.some(option=>option.push));
  hero.stamina=20;
  assert.ok(!b.targets.includes(a));
});

test('move and shove evaluates the destination and remaining stamina',()=>{
  const {b,hero,z:[a,c]}=arena([12],[13]);
  hero.stamina=15;
  b.beginTurn();
  assert.equal(b.planStrike(a),false);
  hero.stamina=35;
  b.beginTurn();
  assert.ok(b.planStrike(a));
  assert.deepEqual(b.attackOptions.map(o=>o.key),['weak','strong']);
  assert.ok(b.move());
  attack(b,a,'strong');
  assert.deepEqual([a.position,c.position,hero.stamina],[at(13),at(14),0]);
});

test('reactions, fallback and explicit weaker preferences match the guide',()=>{
  for (const [defense,cost,loss,damage] of [['counter',[25,35],[0,0],20],['full',[10,15],[0,0],0],
    ['partial',[5,10],[5,10],0],['none',[0,0],[15,25],0]]) {
    for (const i of [0,1]) {
      const result = reaction({defense,stamina:45},!!i);
      assert.deepEqual([result.key,result.cost,result.loss,result.counter],[defense,cost[i],loss[i],damage]);
    }
  }
  for (const [st,first,second] of [[44,'full','full'],[10,'full','partial'],[5,'partial','none'],[0,'none','none']]) {
    const unit={stamina:st,defense:'counter'};
    assert.equal(reaction(unit,false).key,first);
    assert.equal(reaction(unit,true).key,second);
  }
});

test('zombies pay a step per action and only consecutive hits on the same target get a follow-up',()=>{
  for (const distance of [1,2,3]) {
    const {b,hero,z:[enemy]}=arena([10+distance]);
    b.setDefense('none');
    firstEnemy(b);
    for (let i=0;i<distance-1;i++) assert.equal(b.pursue().length,2);
    assert.equal(enemy.position,at(11));
    if (distance<3) assert.equal(attack(b,hero).followUp,false);
    if (distance===1) assert.equal(attack(b,hero).followUp,true);
    assert.equal(hero.hp,[60,85,100][distance-1]);
    assert.equal(b.actions,0);
    assert.equal(hero.actions,0);
  }
  const {b,hero,raul}=arena([11],[9]);
  raul.position=at(12);
  firstEnemy(b);
  attack(b,hero);
  assert.equal(attack(b,raul).followUp,false);
  b.endTurn();
  assert.equal(attack(b,hero).followUp,false);
  assert.equal(attack(b,hero).followUp,true);
  assert.equal(hero.stamina,165);
});

test('a lethal counter cancels the second hit and the scheduler proceeds in order',()=>{
  const {b,hero,z:[a,c]}=arena([11],[9]);
  a.hp=20;
  hero.stamina=45;
  b.setDefense('counter');
  firstEnemy(b);
  attack(b,hero);
  assert.equal(a.hp,0);
  assert.equal(b.actions,0);
  assert.equal(b.strike(),undefined);
  assert.deepEqual([hero.hp,hero.stamina,hero.actions],[100,20,0]);
  b.endTurn();
  assert.equal(b.active,c);
  assert.equal(b.turn,1);
});

test('four-turn three-walker worked example, including per-attack automatic fallback',()=>{
  const {b,hero,z:[a,c,d]}=arena([11],[9],[10,24]);
  hero.stamina=100;
  d.hp=30; // A normal strike must finish this walker without damage from shoves.
  function respond(expected) {
    firstEnemy(b);
    for (const [i,zombie] of [c,d].entries()) {
      if (!zombie.hp) continue;
      assert.equal(b.active,zombie);
      assert.equal(b.pursue().length,2);
      attack(b,hero);
      if (i===0 && d.hp) b.endTurn();
    }
    assert.equal(hero.stamina,expected);
    assert.equal(hero.hp,100);
    b.endTurn();
  }
  attack(b,a,'precise');
  attack(b,c,'shove');
  attack(b,d,'shove');
  respond(10);
  assert.equal(hero.stamina,55);
  b.setDefense('counter');
  attack(b,c,'shove');
  attack(b,d,'shove');
  b.rest();
  respond(15);
  assert.equal(hero.stamina,60);
  b.setDefense('full');
  attack(b,d,'normal');
  attack(b,c,'shove');
  b.rest();
  respond(10);
  attack(b,c,'shove');
  assert.deepEqual([a.hp,c.hp,d.hp,hero.hp,hero.stamina],[0,20,0,100,45]);
});

test('old v3 saves start with fresh reserves, malformed reserves are rejected',()=>{
  const {b}=arena([11]);
  b.endTurn();
  const legacy=createSave(b,camera);
  delete legacy.missionId;
  legacy.units=legacy.units.map(({name,hp,position})=>({name,hp,position}));
  const loaded=restoreSave(legacy,4).battle;
  assert.equal(loaded.active.name,'Raul');
  assert.deepEqual(loaded.units.slice(0,3).map(u=>[u.stamina,u.actions]),[[200,0],[190,3],[200,0]]);
  for (const invalid of [{red:-1},{yellow:100},{stamina:191},{defense:'free'}]) {
    const data=createSave(loaded,camera);
    Object.assign(data.units[1],invalid);
    assert.throws(()=>restoreSave(data,4));
  }
});

test('normal and weak can be chained, and a shove leaves a wounded target alive',()=>{
  const {b,z:[a,c]}=arena([11],[9]);
  attack(b,a,'normal');
  attack(b,a,'weak');
  assert.equal(a.hp,0);
  c.hp=5;
  assert.equal(attack(b,c,'shove').attack.displacement.length,1);
  assert.equal(c.hp,5);
  assert.equal(b.actions,0);
  assert.equal(b.active.stamina,115);
});

test('a follow-up counter uses 35 without consuming the next survivor turn',()=>{
  const {b,hero,z:[a]}=arena([11]);
  hero.stamina=55;
  b.setDefense('counter');
  firstEnemy(b);
  assert.equal(hero.stamina,70);
  attack(b,hero);
  assert.equal(hero.stamina,45);
  assert.equal(attack(b,hero).defense.cost,35);
  assert.deepEqual([a.hp,hero.hp,hero.stamina,hero.actions],[0,100,10,0]);
  b.endTurn();
  assert.equal(b.actions,3);
  assert.equal(hero.stamina,55);
});

test('Precise is selected by default when affordable after any movement',()=>{
  for (const [x,stamina,expected] of [[11,75,'precise'],[11,74,'normal'],[12,80,'precise'],[12,79,'normal']]) {
    const {b,hero,z:[enemy]}=arena([x]);
    hero.stamina=stamina;
    b.updateRoutes();
    if (x===11) b.select(enemy.position);
    else assert.ok(b.planStrike(enemy));
    assert.equal(b.attackKey,expected);
  }
});
