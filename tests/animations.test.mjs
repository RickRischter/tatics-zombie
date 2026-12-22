import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Termites, attackPose, chooseAttack, configureAnimations } from '../src/rendering/animations.js';
import { contact } from '../src/rendering/camera.js';
import { impactTexture } from '../src/audio/impact.js';
import defaults from '../src/rendering/animations.json' with { type: 'json' };

test('two termites keep separate clocks and travel between fixed stops', t => {
  const bugs = new Termites();
  const values = [.1,.1,0,.1,.99,.9];
  t.mock.method(Math,'random',()=>values.shift() ?? .5);
  const preset = structuredClone(defaults);
  Object.assign(preset.termites,{count:[2,2],restSeconds:[20,30],walkSeconds:[1,1]});
  configureAnimations(preset);
  const pixels = [];
  const draw = dt => {
    pixels.length = 0;
    const sizes = [];
    bugs.draw({fillRect:(x,y,w,h)=>{
      pixels.push([x,y]);
      sizes.push([w,h]);
    }},1,0,0,dt);
    const n = preset.termites.pixelSize;
    assert.deepEqual(sizes, [[2*n,n],[n,2*n]]);
    return structuredClone(pixels);
  };
  const initial = draw(0);
  assert.deepEqual(draw(19.9),initial);
  const during = draw(.25);
  assert.notDeepEqual(during[0],initial[0]);
  assert.deepEqual(during[1],initial[1]);
  const after = draw(.9);
  assert.ok(preset.termites.stops.some(([x,y])=>x===after[0][0] && y===after[0][1]));
  assert.deepEqual(draw(1),after);
  configureAnimations(defaults);
});

test('weapon selection, forced zombie attacks and timed contact use the same attack preset', () => {
  const attacks = [chooseAttack({name:'Finn'}),chooseAttack({name:'Ivy'})];
  for (const biteChance of [1,0]) {
    configureAnimations({...defaults,biteChance});
    attacks.push(chooseAttack({enemy:true}));
  }
  assert.deepEqual(attacks.map(a=>a.kind),['axe','knife','bite','swat']);
  for (const attack of attacks) {
    assert.equal(attackPose({attack,progress:contact}).lunge,attack.lunge);
    assert.equal(attackPose({attack,progress:1}).lunge,0);
    const samples = new Float32Array(12000);
    impactTexture(samples,48000,attack.kind);
    assert.ok(samples.every(Number.isFinite));
    assert.ok(samples.some(x=>Math.abs(x)>.01));
  }
  configureAnimations(defaults);
});
