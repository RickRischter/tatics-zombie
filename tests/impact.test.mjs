import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Field } from "../src/rendering/field.js";
const noop=()=>{};
const ctx=new Proxy({}, {get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):t[k]??noop});
function element(){
  const e={addEventListener(name, fn) { this[name] = fn; }, clientWidth:667,clientHeight:320,style:{},children:[],dataset:{},classList:{add:noop,toggle:noop,remove:noop},getContext:()=>ctx,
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
import { ambushSpeech } from '../src/core/meadow-ridge.js';
import { Battle, tileAt, packId } from '../src/core/tactics.js';

test('board controls preview moves and attacks, play one impact and require explicit pack pickup', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis, 'fetch', async url => new Response(await readFile(url)));
  let frame, keydown, sounds = 0;
  t.mock.method(document, 'addEventListener', (type, fn) => {
    if (type === 'keydown') keydown = fn;
  });
  const key = key => keydown({key, target: {tagName:'CANVAS'}, preventDefault:noop});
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
    this.units[3].position = tileAt(3, 22).id;
    return begin.call(this);
  };
  try {
    await import('../game.js');
    get('next-mission').onclick();
    get('play').onclick();
    get('again').onclick();
    frame(0);
    get('skip-intro').onclick();
    assert.equal(get('mission-banner').hidden, false);
    assert.equal(get('mission-banner').dataset.mode, 'intro');
    t.mock.timers.tick(4500);
    assert.equal(get('mission-banner').hidden, true);
    assert.equal(get('rest').hidden,true);
    get('targets').children[0].onclick();
    frame(80);
    assert.equal(sounds, 0);
    assert.match(get('primary').innerHTML, /Strike/);
    const chooseNormal = () => get('attack-choices').children.find(button=>button.innerHTML.includes('Normal')).onclick();
    chooseNormal();
    assert.equal(current.actions,3);
    assert.equal(get('st-spent').style.width,'22.5%');
    assert.equal(get('st-after').textContent,155);
    chooseNormal();
    assert.equal(current.actions,2);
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
    const enemy = current.units[3];
    enemy.position = tileAt(5,22).id;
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
    assert.equal(current.position, tileAt(4,22).id);
    assert.equal(enemy.hp, 10);
    assert.equal(sounds, 2);

    // Arrow navigation can cross any tile and plan a strike beyond movement range.
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);
    const walker = current.units[3];
    walker.position = tileAt(7,22).id;
    current.updateRoutes();
    for (let i=0;i<5;i++) key('ArrowRight');
    assert.equal(current.plannedEnemy,walker);
    assert.equal(current.path.length,4);
    assert.equal(get('attack-choices').childElementCount,5);
    assert.equal(get('st-spent').style.width,'37.5%');
    assert.equal(get('st-after').textContent,125);
    assert.equal(field.cursor,walker.position);
    for (let i=0;i<23;i++) key('ArrowUp');
    assert.equal(field.cursor,tileAt(7,0).id);
    key('Enter');
    assert.equal(current.active.name,'Finn');
    assert.equal(current.actions,3);
    key('Escape');
    assert.equal(field.cursor,null);
    for (let i=0;i<5;i++) key('ArrowRight');
    key('Enter');
    assert.equal(current.position,tileAt(6,22).id);

    // Unaffordable orders are absent. Changing the AP choice only previews it.
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);
    current.units[3].position=tileAt(15,22).id;
    current.active.stamina=55;
    current.updateRoutes();
    for (let i=0;i<5;i++) key('ArrowRight');
    const moves=get('move-choices');
    assert.equal(moves.childElementCount,2);
    moves.children[0].onclick();
    moves.children[1].onclick();
    assert.equal(current.actions,3);
    assert.equal(get('st-spent').style.width,'27.5%');
    assert.equal(get('st-after').textContent,0);
    moves.children[1].onclick();
    assert.equal(current.actions,0);
    assert.equal(current.position,tileAt(7,22).id);
    assert.equal(current.active.stamina,0);

    // The mission objectives only change after an explicit pickup.
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);
    assert.equal(get('wave-count').textContent, 'Grab the backpack');
    current.position = tileAt(24,23).id;
    current.beginTurn();
    current.select(packId);
    get('primary').onclick();
    for (let t = 1920; t <= 2240; t += 80) frame(t);
    assert.equal(current.hasPack, false);
    assert.equal(get('primary').textContent, 'Pick Up');
    get('primary').onclick();
    assert.equal(current.hasPack, true);
    assert.equal(get('wave-count').textContent, 'Reach the exit · 0/3');
    assert.equal(get('pack-status').textContent, 'Complete');
    assert.equal(current.canUndo, false);
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);

    // Reaching green tiles without the backpack pauses the game until dismissal.
    current.position = tileAt(54,1).id;
    current.beginTurn();
    current.select(tileAt(54,0).id);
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
    current.select(tileAt(55,0).id);
    get('primary').onclick();
    for (let t = 3440; t <= 3760; t += 80) frame(t);
    assert.equal(get('mission-banner').hidden, true);
    assert.equal(get('wave-count').textContent, 'Reach the exit · 1/3');
    assert.equal(get('exit-status').textContent, '1/3');

    // A trigger stays hidden until the player explicitly ends this survivor’s turn.
    get('again').onclick();
    get('skip-intro').onclick();
    t.mock.timers.tick(4500);
    current.endTurn();
    current.position = tileAt(11,22).id;
    current.beginTurn();
    current.select(tileAt(11,21).id);
    get('primary').onclick();
    for (let t = 3840; t <= 4080; t += 80) frame(t);
    assert.equal(get('speech').hidden,true);
    assert.equal(current.actions,2);
    assert.equal(current.units.length,12);
    key(' ');
    assert.equal(current.actions,0);
    assert.equal(current.units.length,15);
    assert.equal(get('speech').hidden,false);
    assert.equal(get('speaker-name').textContent,'Raul');
    assert.ok(ambushSpeech.lines.includes(get('line').textContent));
    key('Enter');
    for (let t = 4160; t <= 4800; t += 80) frame(t);
    assert.equal(get('speech').hidden,true);
    assert.equal(current.units.at(-2).position,tileAt(11,20).id);
    assert.equal(current.active.name,'Lia');
    assert.equal(current.turn,1);

    // Automatic end after a multi-action order resolves just once, after the walk finishes.
    current.position = tileAt(24,22).id;
    current.beginTurn();
    current.select(tileAt(27,22).id);
    assert.ok(current.chooseMovement(3));
    get('primary').onclick();
    for (let t=4880; t<=5520; t+=80) frame(t);
    assert.equal(current.actions,0);
    assert.equal(current.units.length,15);
    assert.equal(get('speech').hidden,true);
    for (let t=5600; t<=6000; t+=80) frame(t);
    assert.equal(current.units.length,18);
    assert.equal(get('speaker-name').textContent,'Lia');
    assert.equal(get('speech').hidden,false);
    assert.deepEqual(current.revealed,[0,1]);
  } finally {
    Battle.prototype.beginTurn = begin;
  }
});
