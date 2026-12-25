import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Battle, tiles } from '../src/core/tactics.js';
import { createSave, restoreSave } from '../src/core/save.js';
import { addGame, changeGame, listGames, startupSlot, quickKey, startupKey, autoKey } from '../src/core/library.js';
import { setupSaveMenu } from '../src/save-menu.js';
import { drawMinimap } from '../src/rendering/minimap.js';

class Storage extends Map {
  get length() { return this.size; }
  key(i) { return [...this.keys()][i]; }
  getItem(key) { return this.get(key) ?? null; }
  setItem(key, value) { this.set(key, String(value)); }
  removeItem(key) { this.delete(key); }
}
const field = { zoomLevel: 1, panX: 0, panY: 0 };

test('duplicate names are independent, stale writes rejected and bad entries isolated', () => {
  const storage = new Storage();
  const data = createSave(new Battle(), field);
  const key = addGame(storage, 'Duplicate', data);
  const other = addGame(storage, 'Duplicate', data);
  assert.notEqual(key, other);
  const raw = storage.getItem(key);
  changeGame(storage, key, raw, 'rename', 'Another name');
  assert.throws(() => changeGame(storage, key, raw, 'delete'));
  storage.setItem(other, '{');
  storage.setItem(quickKey, raw);
  assert.throws(() => changeGame(storage, quickKey, raw, 'delete'));
  assert.deepEqual(listGames(storage).map(e => e.name), ['Another name', 'Unnamed save']);
  assert.equal(restoreSave(JSON.parse(storage.getItem(key)), 4).battle.turn, 1);
});

test('map uses one block style, a checkerboard and only living pieces', () => {
  const cells = [], obstacles = [], zombies = [];
  const ctx = {
    fillRect(x,y,w) {
      if (w === 16) cells.push(this.fillStyle);
      if (w === 10) obstacles.push([x,y,this.fillStyle]);
    },
    arc(x,y) { zombies.push([x,y]); },
    beginPath() {}, fill() {},
  };
  const battle = new Battle(2);
  battle.units[3].hp = 0;
  drawMinimap({ getContext: () => ctx }, battle);
  assert.equal(cells.length, tiles.length);
  assert.equal(new Set(cells).size, 5);
  assert.deepEqual(obstacles, tiles.filter(t => t.object && t.object !== 'ridge').map(t => [t.x*16+3, t.y*16+3, '#ada8c2']));
  const tile = tiles[battle.units[4].position];
  assert.deepEqual(zombies, [[tile.x*16+8, tile.y*16+8]]);
});

// Minimal dialog doubles backed by the actual page IDs.
function element() {
  return {
    children: [], dataset: {}, parentElement: {}, classList: { toggle() {} },
    append(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this[name] = value; },
    querySelector() { return this.children.find(child => child['aria-pressed'] === 'true'); },
    showModal() { this.open = true; },
    close() { this.open = false; this.onclose?.(); },
    getContext() { return { fillRect() {}, beginPath() {}, arc() {}, fill() {} }; },
    focus() {}, select() {}, scrollIntoView() {},
  };
}

test('named save workflow, startup selection and JSON import preserve Quick Save', async () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ui = Object.fromEntries([...page.matchAll(/ id="([^"]+)"/g)].map(m => [m[1], element()]));
  globalThis.document = { getElementById: id => ui[id], createElement: element };
  globalThis.localStorage = new Storage();
  let battle = new Battle(3);
  const menu = setupSaveMenu({ field, getBattle: () => battle, resetInput() {}, notice() {},
    resume: state => { battle = state.battle; } });
  const click = id => ui[id].onclick();
  const submit = () => ui['game-editor'].onsubmit({ preventDefault() {} });
  localStorage.setItem(autoKey,'true');
  localStorage.setItem(startupKey,'tatics-zombie.save.missing');
  menu.autoLoad();
  assert.ok(!ui.options.open);
  localStorage.setItem(startupKey,quickKey);
  localStorage.setItem(quickKey,'{bad json');
  menu.autoLoad();
  assert.ok(!ui.options.open);
  localStorage.clear();
  click('menu');
  click('save');
  const quick = localStorage.getItem(quickKey);
  click('show-games');
  click('new-save');
  ui['game-name'].value = 'Practice';
  submit();
  const key = listGames(localStorage)[0].key;
  assert.equal(ui['startup-slot'].children.length, 2);
  ui['startup-slot'].value = key;
  ui['startup-slot'].onchange();
  ui['auto-load'].checked = true;
  ui['auto-load'].onchange();
  click('rename-game');
  ui['game-name'].value = 'Practice 2';
  submit();
  assert.equal(startupSlot(localStorage), key);
  assert.equal(ui['startup-slot'].children[1].textContent, 'Practice 2');
  while (battle.turn === 1) battle.endTurn();
  battle.endTurn();
  click('overwrite-game');
  assert.equal(JSON.parse(localStorage.getItem(key)).turn, 1);
  submit();
  assert.equal(JSON.parse(localStorage.getItem(key)).turn, 2);
  battle = null;
  menu.autoLoad();
  assert.equal(battle.active.name, 'Raul');
  click('menu');
  click('show-games');
  click('delete-game');
  click('cancel-game');
  assert.ok(localStorage.has(key));
  click('delete-game');
  submit();
  assert.equal(localStorage.getItem(autoKey), 'false');
  assert.equal(startupSlot(localStorage), quickKey);
  const file = ui['save-file'];
  file.files = [{ name: 'Scenario.json', text: async () => quick }];
  await file.onchange();
  assert.equal(listGames(localStorage)[0].name, 'Scenario');
  assert.equal(battle.turn, 2);
  click('load-game');
  assert.equal(battle.turn, 1);
  assert.equal(localStorage.getItem(quickKey), quick);
});
