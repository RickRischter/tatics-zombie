import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { configureGrass, drynessAt, grassRevision, setGrassActive } from '../src/art/objects/tall-grass.js';

const preset = JSON.parse(await readFile(new URL('../src/art/objects/tall-grass.json', import.meta.url)));

test('dryness is continuous across tile boundaries and supports uniform endpoints', () => {
  configureGrass({...preset, dryness:.5, drynessVariation:.45});
  const samples = [];
  for (let x=0; x<32; x++) {
    const boundary = x+.5;
    assert.ok(Math.abs(drynessAt(boundary-.0001,2)-drynessAt(boundary+.0001,2)) < .001);
    samples.push(drynessAt(x,2));
  }
  assert.ok(Math.max(...samples)-Math.min(...samples) > .2);
  for (const dryness of [0,1]) {
    configureGrass({...preset,dryness});
    assert.equal(drynessAt(5,3),dryness);
  }
});

test('live editing updates grass only when valid settings change', async t => {
  globalThis.location = {hostname:'localhost'};
  t.mock.timers.enable({apis:['setTimeout']});
  t.mock.method(console,'warn',()=>{});
  let data = {...preset,dryness:0};
  t.mock.method(globalThis,'fetch',async () => Response.json(data));
  const flush = () => new Promise(resolve => setImmediate(resolve));
  setGrassActive(true);
  await flush();
  const first = grassRevision;
  for (const next of [data, {}, {...preset,dryness:1}]) {
    data = next;
    t.mock.timers.tick(1000);
    await flush();
    assert.equal(grassRevision,first+(next.dryness === 1 ? 1 : 0));
  }
  assert.equal(drynessAt(2,4),1);
  setGrassActive(false);
});
