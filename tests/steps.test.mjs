import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { synthesize } from '../src/audio/footsteps/steps.js';
import { Arrival } from '../src/rendering/arrival.js';
import { tiles } from '../src/core/tactics.js';

test('all 18 step combinations produce finite, bounded sounds', async () => {
  const data = JSON.parse(await readFile(new URL('../src/audio/footsteps/steps.json', import.meta.url)));
  for (const actor of [data.human, data.zombie]) {
    for (const ground of [data.dirt, data.grass, data.tallGrass]) {
      for (let take = 0; take < 3; take++) {
        const samples = new Float32Array(16800);
        synthesize(samples, 48000, actor, ground, take, ground === data.tallGrass);
        assert.ok(samples.every(s => Math.abs(s) <= .701));
        assert.ok(samples.some(s => Math.abs(s) > .001));
      }
    }
  }
});

test('intro emits one contact per traversed tile, including both flankers', () => {
  const arrival = new Arrival();
  const count = [0,0,0,0];
  const step = (index, id) => { assert.ok(tiles[id]); count[index]++; };
  while (arrival.tick(.037, step)) {}
  assert.deepEqual(count, [4,4,5,5]);
});
