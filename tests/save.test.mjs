import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, tiles } from '../src/core/tactics.js';
import { canSave, createSave, restoreSave } from '../src/core/save.js';
import { setupSaveMenu } from '../src/save-menu.js';

const camera = { zoomLevel: 2, panX: -5.5, panY: 10 };

test('reload a fresh survivor turn with casualties, camera and current rules', () => {
  const battle = new Battle(3, () => 0);
  battle.endTurn();
  battle.active.hp = 60;
  battle.active.facing = -1;
  battle.active.stamina = 37;
  battle.active.yellow = 4;
  battle.active.defense = 'partial';
  battle.units[2].hp = 0;
  battle.units[2].position = battle.position;
  battle.beginTurn();
  battle.select(battle.routes.keys().next().value);
  const data = createSave(battle, camera);
  assert.deepEqual(Object.keys(data.units[0]), ['name', 'position', 'hp', 'stamina', 'yellow', 'red', 'defense', 'endStamina']);
  assert.equal(data.units[0].endStamina,200);
  assert.ok(!('endStamina' in data.units[1]));
  assert.ok(!('endStamina' in data.units[3]));
  const restored = restoreSave(JSON.parse(JSON.stringify(data)), 4);
  assert.deepEqual(createSave(restored.battle, restored.camera), data);
  assert.equal(restored.battle.active.name, 'Raul');
  assert.equal(restored.battle.facing, 1);
  assert.equal(restored.battle.active.stamina, 37);
  assert.equal(restored.battle.active.defense, 'partial');
  assert.equal(restored.battle.active.red,10);
  assert.equal(restored.battle.actions,3);
  assert.equal(restored.battle.target, null);
  assert.deepEqual(restored.battle.routes, battle.routes);
  assert.equal(restored.battle.upcoming(1), restored.battle.units[3]);
});

test('reject moves, attacks, enemy turns and finished battles', () => {
  const battle = new Battle(1);
  battle.select(battle.routes.keys().next().value);
  battle.move();
  assert.throws(() => createSave(battle, camera));
  battle.undo();
  assert.ok(canSave(battle));
  battle.units[3].position = battle.routes.keys().next().value;
  battle.cycleTarget(1);
  assert.ok(battle.chooseAttack("normal"));
  battle.strike();
  assert.throws(() => createSave(battle, camera));
  battle.endTurn();
  battle.endTurn();
  battle.endTurn();
  assert.throws(() => createSave(battle, camera));
  battle.endTurn();
  battle.units[0].hp = battle.units[1].hp = battle.units[2].hp = 0;
  assert.throws(() => createSave(battle, camera));
});

test('reject incompatible or invalid files', () => {
  const data = createSave(new Battle(1), camera);
  for (const change of [{ saveVersion: 9 }, { mapVersion: 1 }, { turn: -1 },
    { active: data.units[3].name }, { camera: null }, { units: [] }]) {
    assert.throws(() => restoreSave({ ...data, ...change }, 4));
  }
  for (const change of [{ hp: 0 }, { hp: 101 }, { endStamina: -1 }, { endStamina: 201 }, { position: tiles.find(t => t.object).id },
    { position: tiles.length }, { position: data.units[1].position }, { name: 'Unknown' }]) {
    const copy = structuredClone(data);
    Object.assign(copy.units[0], change);
    assert.throws(() => restoreSave(copy, 4));
  }
});

test('menu reloads only when opted in and imports without replacing the slot', async () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key), setItem: (k,v) => storage.set(k,v) };
  let battle = new Battle(2), elements;
  function reload() {
    elements = {};
    globalThis.document = {
      getElementById: id => elements[id] ??= { replaceChildren() {} },
      createElement: () => ({}),
    };
    const menu = setupSaveMenu({
      getBattle: () => battle, field: camera, notice() {}, resetInput() {},
      resume: state => { battle = state.battle; },
    });
    elements.options.showModal = () => { elements.options.open = true; };
    elements.options.close = () => { elements.options.open = false; };
    menu.autoLoad();
    return menu;
  }
  reload();
  battle.endTurn();
  elements.menu.onclick();
  assert.equal(elements['auto-load'].checked, false);
  elements.save.onclick();
  battle = null;
  reload();
  assert.equal(battle, null);
  elements.menu.onclick();
  elements['auto-load'].checked = true;
  elements['auto-load'].onchange();
  const menu = reload();
  assert.equal(battle.active.name, 'Raul');
  elements.menu.onclick();
  assert.equal(elements['auto-load'].checked, true);
  const file = elements['save-file'];
  file.files = [{ text: async () => 'bad file' }];
  await file.onchange();
  assert.equal(battle.active.name, 'Raul');
  file.files = [{ text: async () => JSON.stringify(createSave(new Battle(1), camera)) }];
  await file.onchange();
  assert.equal(battle.active.name, 'Finn');
  battle.select(battle.routes.keys().next().value);
  battle.move();
  menu.handleKey({ key: 'F6', preventDefault() {} });
  assert.equal(elements.save.disabled, true);
  menu.handleKey({ key: 'F9', preventDefault() {} });
  assert.equal(battle.active.name, 'Raul');
});

test('Controls keeps Options open and blocks game shortcuts until returning', () => {
  const elements = {};
  globalThis.document = {
      getElementById: id => elements[id] ??= { replaceChildren() {} },
      createElement: () => ({}),
    };
  const menu = setupSaveMenu({ getBattle: () => null, resetInput() {} });
  const list = { scrollTop: 50 };
  const controls = elements['controls-dialog'];
  controls.querySelector = () => list;
  controls.showModal = () => { controls.open = true; };
  controls.close = () => { controls.open = false; };
  elements.options.open = true;
  elements['show-controls'].onclick();
  assert.ok(controls.open);
  assert.equal(list.scrollTop, 0);
  for (const key of ['F6', 'F9', 'Enter', 'Escape']) {
    assert.equal(menu.handleKey({ key }), true);
  }
  elements['back-options'].onclick();
  assert.equal(controls.open, false);
  assert.equal(elements.options.open, true);
});

test('pack stays recovered when a new turn is saved and reopened', () => {
  const battle = new Battle();
  battle.hasPack = true;
  battle.endTurn();
  const data = createSave(battle, camera);
  const restored = restoreSave(data, 4).battle;
  assert.ok(restored.hasPack);
  assert.equal(restored.active.name, 'Raul');
});

test('the pack near the bend is optional, requires an action, and saved separately from the road pack', async () => {
  const { bonusPackId, tileAt } = await import('../src/core/tactics.js');
  const battle = new Battle();
  battle.position = tileAt(54,21).id;
  battle.beginTurn();
  battle.select(bonusPackId);
  battle.move();
  assert.equal(battle.hasPack, false);
  assert.equal(battle.hasBonusPack, false);
  assert.ok(battle.canPickUp);
  battle.undo();
  assert.equal(battle.hasBonusPack, false);
  battle.select(bonusPackId);
  battle.move();
  assert.ok(battle.pickUp());
  assert.ok(!battle.canUndo);
  battle.endTurn();
  const data = createSave(battle, camera);
  const loaded = restoreSave(data, 4).battle;
  assert.equal(loaded.hasBonusPack, true);
  assert.equal(loaded.hasPack, false);
  loaded.units[0].position = tileAt(54,0).id;
  loaded.units[1].position = tileAt(55,0).id;
  loaded.units[2].position = tileAt(56,0).id;
  assert.equal(loaded.outcome, null);
  delete data.hasBonusPack;
  assert.equal(restoreSave(data, 4).battle.hasBonusPack, false);
});

test('clouds, expired sites, casualties and initial roster survive a reload',()=>{
  const b=new Battle();
  while(b.turn===1) b.endTurn();
  const warned=restoreSave(createSave(b,camera),4).battle;
  assert.deepEqual(warned.warnings,b.mission.traps.rear);
  warned.position=warned.warnings[0];
  while(warned.turn===2) warned.endTurn();
  warned.units.at(-1).hp=0;
  const data=createSave(warned,camera);
  const restored=restoreSave(data,4).battle;
  assert.deepEqual(createSave(restored,camera),data);
  assert.equal(restored.zombieCount,9);
  assert.equal(restored.arrivals.length,b.mission.traps.rear.length-1);
  assert.ok(restored.units.at(-1).alerted);
  assert.deepEqual(restored.warnings,[]);
  for (const revealed of [['rear','rear'],['invalid'],[1,3],null]) {
    assert.throws(()=>restoreSave({...data,revealed},4));
  }
  assert.throws(()=>restoreSave({...data,mapVersion:2},4));
});
