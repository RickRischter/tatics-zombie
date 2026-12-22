import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { moanBuffer } from '../src/audio/zombies/moans.js';
import { configureMotion, measureWind } from '../src/core/wind.js';
import { Butterflies } from '../src/rendering/butterflies.js';

test('four moan contours yield distinct bounded mono signals at both ends of the ranges', async () => {
  const config = JSON.parse(await readFile(new URL('../src/audio/zombies/moans.json', import.meta.url)));
  const ctx = { sampleRate: 48000, createBuffer(channels, size) {
    assert.equal(channels, 1);
    const data = new Float32Array(size);
    return { getChannelData: () => data };
  }};
  for (const index of [0,1]) {
    const lengths = new Set();
    for (let take=0; take<4; take++) {
      const voice = { take };
      for (const key of ['pitchHz','roughness','timeScale','resonance']) voice[key] = config[key][index];
      const data = moanBuffer(ctx, voice).getChannelData(0);
      assert.ok(data.every(x => Math.abs(x)<.56));
      assert.ok(data.some(x => Math.abs(x)>.5));
      lengths.add(data.length);
    }
    assert.equal(lengths.size, 4);
  }
});

test('butterflies fade, drift downwind and expire', async () => {
  const m = JSON.parse(await readFile(new URL('../src/audio/environment/wind/motion.json', import.meta.url)));
  configureMotion({...m, responseSeconds:0, particleFadeSeconds:1, butterflyWindPxPerSec:620});
  measureWind(m.fullWindDb,.1);
  const group = new Butterflies();
  group.delay = 12;
  const b = { type:1, x:100, y:100, vx:0, vy:0, age:0, life:5, flap:25 };
  group.swarm.push(b);
  const ctx = { fillRect(){}, save(){}, restore(){} };
  group.draw(ctx,1000,600,.05);
  assert.ok(b.x > 125);
  assert.equal(ctx.globalAlpha,.05);
  b.age = 4.75;
  group.draw(ctx,1000,600,.05);
  assert.ok(ctx.globalAlpha < .21);
  group.draw(ctx,1000,600,.25);
  assert.equal(group.swarm.length,0);
});

test('butterflies spawn in calm air and survive sustained gusts on a small screen', async () => {
  const m = JSON.parse(await readFile(new URL('../src/audio/environment/wind/motion.json', import.meta.url)));
  configureMotion({...m, responseSeconds:0, butterflyCount:5, butterflyLifeSeconds:[20,40],
    butterflySpawnSeconds:[.5,1.5]});
  const group = new Butterflies();
  const ctx = { fillRect(){}, save(){}, restore(){} };
  measureWind(-Infinity,.05);
  for (let i=0; i<140; i++) group.draw(ctx,320,180,.05);
  assert.equal(group.swarm.length,5);
  const first = group.swarm[0];
  measureWind(m.fullWindDb,.05);
  for (let i=0; i<240; i++) {
    group.draw(ctx,320,180,.05);
    assert.equal(group.swarm[0],first);
    assert.ok(first.x>0 && first.x<320 && first.y>0 && first.y<180);
  }
});
