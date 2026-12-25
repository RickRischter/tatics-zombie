// Run from the repository root with node helpers-human/finn-escape.mjs
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Battle, routesFrom, inReach } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';

const initial = Battle.escape();
const snapshot = createSave(initial, {zoomLevel:2, panX:0, panY:0});
const exit = initial.tiles.find(tile => tile.exit);
const records = [];
for (const tile of initial.tiles) {
  initial.select(tile.id);
  const options = tile.id === initial.position ? [null] : initial.moveOptions;
  for (const [index,order] of options.entries()) {
    const battle = restoreSave(snapshot,4).battle;
    const finn = battle.active;
    if (order) {
      battle.select(tile.id);
      assert.ok(battle.chooseMovement(order.count,order.segments.join('+')));
      assert.ok(battle.move());
    }
    battle.endTurn();
    const committed = finn.stamina;
    const activated = new Set();
    while (battle.active.enemy && !battle.outcome) {
      if (!battle.retryPass) assert.ok(!activated.has(battle.active));
      activated.add(battle.active);
      while (!battle.actionsComplete && !battle.outcome) {
        const target = battle.targets[0];
        if (target) {
          battle.select(target.position);
          assert.ok(battle.strike());
        } else battle.pursue();
      }
      battle.endTurn();
    }
    const occupied = new Set(battle.living.filter(u => u.enemy).map(u => u.position));
    const adjacent = [...occupied].filter(id => inReach(id,tile.id,battle.mission)).length;
    const free = [battle.tileAt(tile.x+1,tile.y),battle.tileAt(tile.x-1,tile.y),
      battle.tileAt(tile.x,tile.y-1),battle.tileAt(tile.x,tile.y+1)]
      .filter(t => t && !t.object && !occupied.has(t.id)).length;
    const path = routesFrom(tile.id,battle.tiles.length,occupied,battle.mission).get(exit.id);
    const affordable = !!finn.hp && battle.routes.has(exit.id);
    if (finn.hp) {
      assert.equal(battle.turn,2);
      assert.equal(activated.size,battle.units.length-1);
    }
    const result = !finn.hp ? 'dead' : !free ? 'trapped' : affordable ? 'victory' : 'delayed';
    records.push({
      x:tile.x, y:tile.y, cheapest:index===0, split:order?.segments.join('+') ?? 'pass',
      cost:order?.cost ?? 0, committed, hp:finn.hp, stamina:finn.stamina,
      adjacent, free, path:path?.length ?? '', affordable, pending:battle.warnings.length, result,
    });
    if (affordable) {
      battle.select(exit.id);
      battle.move();
      assert.equal(battle.outcome,'Victory');
    }
  }
}
const csv = [Object.keys(records[0]), ...records.map(Object.values)].map(row => row.join(',')).join('\n');
writeFileSync(new URL('../docs/finns_escape/turn-one.csv',import.meta.url),csv+'\n');
for (const cheapest of [true,false]) {
  const rows = records.filter(row => row.cheapest === cheapest);
  console.log(cheapest ? 'Cheapest' : 'Alternatives',rows.length,
    Object.fromEntries(['victory','delayed','trapped','dead'].map(key => [key,rows.filter(r=>r.result===key).length])));
}
