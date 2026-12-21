import assert from 'node:assert/strict';
const noop=()=>{};
const ctx=new Proxy({}, {get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):t[k]??noop});
function element(){
  const e={clientWidth:667,clientHeight:320,style:{},children:[],dataset:{},classList:{toggle:noop},getContext:()=>ctx,
  getBoundingClientRect:()=>({left:0,top:0,width:667,height:320}),setPointerCapture:noop,focus:noop,setAttribute:noop,
  append(child){this.children.push(child)},replaceChildren(){this.children=[]},
  get childElementCount(){return this.children.length},get firstChild(){return {getContext:()=>ctx}}};
  return e;
}
const els=new Map(); const get=id=>{if(!els.has(id))els.set(id,element()); return els.get(id)};
globalThis.document={getElementById:get,createElement:element,querySelectorAll:()=>[],addEventListener:noop};
globalThis.window={addEventListener:noop};
globalThis.screen={};
globalThis.matchMedia=()=>({matches:false,addEventListener:noop});
import { test } from 'node:test';
import { Battle, tileAt } from '../src/core/tactics.js';

test('a confirmed hit produces exactly one cue, with no audio during preview', async () => {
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
  const begin = Battle.prototype.beginTurn;
  Battle.prototype.beginTurn = function () {
    this.units[2].position = tileAt(5, 11).id;
    return begin.call(this);
  };
  try {
    await import('../game.js');
    get('play').onclick();
    get('again').onclick();
    frame(0);
    get('targets').children[0].onclick();
    frame(80);
    assert.equal(sounds, 0);
    assert.match(get('primary').innerHTML, /Strike/);
    get('primary').onclick();
    for (let t = 160; t <= 960; t += 80) frame(t);
    assert.equal(sounds, 1);
  } finally {
    Battle.prototype.beginTurn = begin;
  }
});
