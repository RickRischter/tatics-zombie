import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { attachWind, setWindActive } from '../src/audio/environment/wind/wind.js';

import { wind as state, configureMotion, measureWind, particleSpeed } from '../src/core/wind.js';
const motion = JSON.parse(await readFile(new URL('../src/audio/environment/wind/motion.json', import.meta.url)));
const preset = JSON.parse(await readFile(new URL('../src/audio/environment/wind/wind.json', import.meta.url)));

test('wind produces stereo audio with ten-second fades independent of live settings', async () => {
  let Wind, meter;
  globalThis.AudioWorkletProcessor = class { port = { postMessage(data) { meter = data; } }; };
  globalThis.registerProcessor = (name, processor) => { Wind = processor; };
  globalThis.sampleRate = 48000;
  await import('../src/audio/environment/wind/wind-processor.js');
  const wind = new Wind();
  const set = data => wind.port.onmessage({ data });
  function render() {
    let power = 0, difference = 0;
    for (let block = 0; block < 375; block++) {
      const left = new Float32Array(128), right = new Float32Array(128);
      wind.process([], [[left, right]]);
      for (let i = 0; i < left.length; i++) {
        power += left[i] ** 2 + right[i] ** 2;
        difference += Math.abs(left[i] - right[i]);
      }
    }
    assert.ok(Number.isFinite(power));
    assert.ok(power === 0 || difference > 0);
    return power;
  }
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
  assert.equal(render(), 0);
  set({ ...preset, volume: .25 });
  assert.ok(render() > 0);
  near(wind.envelope, .1);
  assert.ok(Number.isFinite(meter.dbFS));
  set({ ...preset, volume: 0 });
  assert.ok(render() > 0);
  assert.equal(render(), 0);
  near(wind.envelope, .3);
  set({ ...preset, volume: .25 });
  for (let i = 0; i < 7; i++) assert.ok(render() > 0);
  assert.equal(wind.envelope, 1);
  set(null);
  for (let i = 1; i <= 9; i++) {
    assert.ok(render() > 0);
    near(wind.envelope, 1 - i / 10);
  }
  assert.ok(render() > 0);
  assert.equal(wind.envelope, 0);
  assert.equal(meter.dbFS, -Infinity);
  assert.equal(render(), 0);
  // Interrupt a new fade and still fade smoothly to zero over ten seconds.
  set(preset);
  render();
  near(wind.envelope, .1);
  set(null);
  render();
  near(wind.envelope, .09);
  for (let i = 0; i < 9; i++) render();
  assert.equal(wind.envelope, 0);
  assert.equal(render(), 0);
});

test('localhost reloads wind in place and cancels polling outside the mission', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.location = { hostname: 'localhost' };
  const sent = [];
  let settings = preset, nodes = 0;
  globalThis.AudioWorkletNode = class {
    constructor() { nodes++; }
    port = { postMessage: data => sent.push(data) };
    connect() {}
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.cache, 'no-store');
    return Response.json(url.pathname.endsWith("motion.json") ? motion : settings);
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  setWindActive(true);
  await flush();
  assert.deepEqual(state.motion, motion);
  attachWind({ audioWorklet: { async addModule() {} } });
  await flush();
  settings = { ...preset, strength: .63 };
  t.mock.timers.tick(1000);
  await flush();
  setWindActive(false);
  t.mock.timers.tick(2000);
  await flush();
  assert.deepEqual(sent, [preset, settings, null]);
  assert.equal(nodes, 1);
  assert.equal(fetch.mock.calls.length, 4);
});

test('wind maps measured levels to clamped bends and thresholded particle speed', () => {
  configureMotion({ ...motion, calmDb: -40, fullWindDb: -20, responseSeconds: 0,
    particleThreshold: .5, particleStartPxPerSec: 30, particleSlope: 200 });
  measureWind(-50, .05);
  assert.equal(state.speed, 0);
  measureWind(-30, .05);
  assert.equal(state.speed, .5);
  assert.equal(particleSpeed(), 0);
  measureWind(-25, .05);
  assert.equal(particleSpeed(), 80);
  measureWind(-10, .05);
  assert.equal(state.speed, 1);
  measureWind(-Infinity, .05);
  assert.equal(state.speed, 0);
});

test('particles reverse smoothly and keep moving while fading', async () => {
  const { WindParticles } = await import('../src/rendering/wind.js');
  configureMotion({ ...motion, responseSeconds: 0, particleThreshold: .5, particleFadeSeconds: 1 });
  const p = new WindParticles();
  const ctx = { save() {}, restore() {}, fillRect() {} };
  measureWind(motion.fullWindDb, .05);
  p.draw(ctx, 300, 200, .5);
  assert.equal(p.opacity, .5);
  const distance = p.distance;
  measureWind(motion.calmDb, .05);
  p.draw(ctx, 300, 200, .25);
  assert.equal(p.opacity, .25);
  assert.ok(p.distance > distance);
  p.draw(ctx, 300, 200, .25);
  assert.equal(p.opacity, 0);
});
