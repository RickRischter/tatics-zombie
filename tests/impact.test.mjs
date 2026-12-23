import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Field } from "../src/rendering/field.js";
const noop=()=>{};
const ctx=new Proxy({}, {get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):t[k]??noop});
function element(){
  const e={addEventListener(name, fn) { this[name] = fn; }, clientWidth:667,clientHeight:320,style:{},children:[],dataset:{},classList:{toggle:noop,remove:noop},getContext:()=>ctx,
  getBoundingClientRect:()=>({left:0,top:0,width:667,height:320}),setPointerCapture:noop,focus:noop,setAttribute:noop,
  append(child){this.children.push(child)},replaceChildren(){this.children=[]},
  get childElementCount(){return this.children.length},get firstChild(){return {getContext:()=>ctx}}};
  return e;
}
const els=new Map(); const get=id=>{if(!els.has(id))els.set(id,element()); return els.get(id)};
globalThis.document={getElementById:get,createElement:element,querySelectorAll:()=>[],querySelector:get,addEventListener:noop};
globalThis.window={addEventListener:noop};
globalThis.screen={};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop});
import { test } from 'node:test';
import { Battle, tileAt, packId } from '../src/core/tactics.js';

test('a confirmed hit produces exactly one cue, with no audio during preview', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(url)));
  let frame, sounds = 0;
  globalThis.requestAnimationFrame = callback => { frame = callback; };
  globalThis.location = { protocol: process.env.TEST_PROTOCOL || 'https:' };
  const param = { setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop };
  globalThis.AudioContext = class {
    state = 'running';
    currentTime = 0;
    createOscillator() {
      return { frequency: param, connect: noop, start() { sounds++; }, stop: noop };
    }
    createGain() { return { gain: param, connect: noop }; }
  };
  let current, field;
  const resize = Field.prototype.resize;
  t.mock.method(Field.prototype, 'resize', function (battle) {
    current = battle;
    field = this;
    return resize.call(this, battle);
  });
  const begin = Battle.prototype.beginTurn;
  Battle.prototype.beginTurn = function () {
    this.units[2].position = tileAt(5, 7).id;
    return begin.call(this);
  };
  try {
    await import('../game.js');
    get('play').onclick();
    get('again').onclick();
    frame(0);
    get('skip-intro').onclick();
    assert.equal(get('mission-banner').hidden, false);
    assert.equal(get('mission-banner').dataset.mode, 'intro');
    t.mock.timers.tick(4500);
    assert.equal(get('mission-banner').hidden, true);
    get('targets').children[0].onclick();
    frame(80);
    assert.equal(sounds, 0);
    assert.match(get('primary').innerHTML, /Strike/);
    get('primary').onclick();
    for (let t = 160; t <= 960; t += 80) frame(t);
    assert.equal(sounds, 1);

    // A fresh mission with a distant enemy. Exercise the actual wheel and pointer handlers.
    get('again').onclick();
    get('skip-intro').onclick();
    assert.equal(get('mission-banner').hidden, false);
    assert.equal(get('mission-banner').dataset.mode, 'intro');
    t.mock.timers.tick(4500);
    assert.equal(get('mission-banner').hidden, true);
    const canvas = get('field');
    const level = field.zoomLevel;
    canvas.wheel({deltaY: 100, clientX: 300, clientY: 150, preventDefault: noop});
    assert.equal(field.zoomLevel, level - 1);
    const enemy = current.units[2];
    enemy.position = tileAt(7,7).id;
    current.updateRoutes();
    const p = field.screenPoint(enemy.position, 20);
    const event = {button: 0, isPrimary: true, pointerId: 1, clientX: p.x, clientY: p.y};
    const click = () => { canvas.onpointerdown(event); canvas.onpointerup(event); };
    click();
    assert.match(get('primary').innerHTML, /Move .* Attack/);
    assert.equal(current.path.length, 2);
    assert.equal(enemy.hp, 40);
    get('secondary').onclick();
    assert.equal(current.plannedEnemy, null);
    click();
    click();
    for (let t = 1040; t <= 1840; t += 80) frame(t);
    assert.equal(current.position, tileAt(6,7).id);
    assert.equal(enemy.hp, 20);
    assert.equal(sounds, 2);

    // The mission objectives also track actual collection and undo.
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);
    assert.equal(get('wave-count').textContent, 'Grab the backpack');
    current.position = tileAt(7,8).id;
    current.beginTurn();
    current.select(packId);
    get('primary').onclick();
    for (let t = 1920; t <= 2240; t += 80) frame(t);
    assert.equal(current.hasPack, true);
    assert.equal(get('wave-count').textContent, 'Reach the exit · 0/2');
    assert.equal(get('pack-status').textContent, 'Complete');
    get('secondary').onclick();
    assert.equal(current.hasPack, false);
    assert.equal(get('wave-count').textContent, 'Grab the backpack');

    // Reaching green tiles without the backpack pauses the game until dismissal.
    current.position = tileAt(30,8).id;
    current.beginTurn();
    current.select(tileAt(31,8).id);
    get('primary').onclick();
    for (let t = 2320; t <= 2640; t += 80) frame(t);
    assert.equal(get('mission-banner').hidden, false);
    assert.equal(get('mission-banner').dataset.mode, 'warning');
    assert.equal(get('banner-continue').hidden, false);
    t.mock.timers.tick(6000);
    for (let t = 2720; t <= 3360; t += 80) frame(t);
    assert.equal(get('mission-banner').hidden, false);
    assert.equal(current.turn, 1);
    get('primary').onclick(); // blocked while the warning is open
    assert.equal(current.turn, 1);
    get('banner-continue').onclick();
    assert.equal(get('mission-banner').hidden, true);
    assert.equal(current.outcome, null);

    // Extraction with the backpack shows progress and no warning.
    current.hasPack = true;
    current.beginTurn();
    current.select(tileAt(31,9).id);
    get('primary').onclick();
    for (let t = 3440; t <= 3760; t += 80) frame(t);
    assert.equal(get('mission-banner').hidden, true);
    assert.equal(get('wave-count').textContent, 'Reach the exit · 1/2');
    assert.equal(get('exit-status').textContent, '1/2');
  } finally {
    Battle.prototype.beginTurn = begin;
  }
});
