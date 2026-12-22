import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createSave } from '../src/core/save.js';
import { quickKey, autoKey } from '../src/core/library.js';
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
import { Battle } from '../src/core/tactics.js';

test('auto-load starts the wind without a pointer or keyboard gesture', async t => {
  const save = createSave(new Battle(), {zoomLevel: 2, panX: 0, panY: 0});
  const storage = new Map([[autoKey,'true'], [quickKey, JSON.stringify(save)]]);
  globalThis.localStorage = {getItem: key => storage.get(key)};
  globalThis.location = {protocol:'https:'};
  globalThis.requestAnimationFrame = noop;
  get('options').close = noop;
  const preset = JSON.parse(await readFile(new URL('../src/audio/environment/wind/wind.json', import.meta.url)));
  t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(url)));
  let resumed = false;
  const started = Promise.withResolvers();
  globalThis.AudioContext = class {
    state = 'suspended';
    audioWorklet = { async addModule() {} };
    async resume() { resumed = true; this.state = 'running'; }
  };
  globalThis.AudioWorkletNode = class {
    port = {postMessage: started.resolve};
    connect() {}
  };
  try {
    await import('../game.js');
    assert.ok(resumed);
    assert.deepEqual(await started.promise, preset);
  } finally {
    delete globalThis.localStorage;
    delete globalThis.AudioWorkletNode;
  }
});
