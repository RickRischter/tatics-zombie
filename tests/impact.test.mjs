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
import { Battle, tileAt } from '../src/core/tactics.js';

test('a confirmed hit produces exactly one cue, with no audio during preview', async t => {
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
  } finally {
    Battle.prototype.beginTurn = begin;
  }
});
