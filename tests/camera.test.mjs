import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Field, zoomLevels, defaultZoomLevel, pinchStep } from '../src/rendering/field.js';
import { Battle, tiles, size } from '../src/core/tactics.js';

// Canvas drawing is irrelevant here; exercise the real projection and hit
// testing with a lightweight stand-in for the browser's rendering context.
const noop = () => {};
function canvas(width = 667, height = 320) {
  const ctx = new Proxy({}, {
    get: (target, key) => key === 'createLinearGradient'
      ? () => ({ addColorStop: noop })
      : target[key] ?? noop,
  });
  return {
    clientWidth: width, clientHeight: height, style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
  };
}
globalThis.document = { createElement: () => canvas() };

function camera(width, height) {
  const battle = new Battle();
  const field = new Field(canvas(width, height), canvas(width, height));
  field.resize(battle);
  return { battle, field };
}

test('four zoom levels surround the original two, with the original overview as default', () => {
  assert.deepEqual(zoomLevels, [.75, 1, 2.1, 3.2]);
  for (const [width, height] of [[667,320], [1280,800]]) {
    const { field, battle } = camera(width, height);
    assert.equal(field.zoomLevel, defaultZoomLevel);
    let previous = Infinity;
    for (let level = 0; level < zoomLevels.length; level++) {
      field.zoomLevel = level;
      field.reframe(battle);
      assert.ok(field.canvas.width < previous);
      previous = field.canvas.width;
    }
  }
});

test('every corner can be moved into the usable center at every zoom level', () => {
  for (const [width, height] of [[667,320], [1280,800]]) {
    const { field, battle } = camera(width, height);
    for (let level = 0; level < zoomLevels.length; level++) {
      field.zoomLevel = level;
      field.reframe(battle);
      for (const id of [0, size - 1, size * (size - 1), size * size - 1]) {
        const position = field.positions[id];
        const x = field.land.width / 2 - position.x;
        const y = field.land.height / 2 - position.y + 12;
        field.pan(x, y);
        assert.equal(field.panX, x);
        assert.equal(field.panY, y);
        const screen = field.screenPoint(id);
        assert.ok(Math.abs(screen.x - width / 2) < 2);
        assert.ok(screen.y > height * .25 && screen.y < height * .70);
        assert.equal(field.hit(screen.x, screen.y), id);
        // The camera can travel beyond the position needed to center a corner.
        assert.ok(field.panLimitX > Math.abs(x));
        assert.ok(field.panLimitY > Math.abs(y));
      }
      field.pan(Infinity, -Infinity);
      assert.equal(field.panX, field.panLimitX);
      assert.equal(field.panY, -field.panLimitY);
      field.pan(-Infinity, Infinity);
      assert.equal(field.panX, -field.panLimitX);
      assert.equal(field.panY, field.panLimitY);
    }
  }
});

test('zoomed camera automatically centers an active corner unit without clipping', () => {
  const { field, battle } = camera(667,320);
  for (const level of [2,3]) {
    field.zoomLevel = level;
    field.reframe(battle);
    for (const tile of tiles) {
      field.centerOn(tile.id);
      const screen = field.screenPoint(tile.id);
      assert.ok(Math.abs(screen.x - field.canvas.clientWidth / 2) < 2);
      assert.ok(screen.y > 80 && screen.y < 224);
    }
  }
});

test('pinch steps follow finger separation, ignore jitter and do not wrap at the limits', () => {
  assert.deepEqual(pinchStep(1, 100, 110), { level: 1, reference: 100 });
  assert.deepEqual(pinchStep(1, 100, 125), { level: 2, reference: 125 });
  assert.deepEqual(pinchStep(2, 125, 117), { level: 2, reference: 125 });
  assert.equal(pinchStep(1, 100, 200).level, 3);
  assert.deepEqual(pinchStep(3, 150, 300), { level: 3, reference: 300 });
  assert.deepEqual(pinchStep(3, 300, 240), { level: 2, reference: 240 });
  assert.deepEqual(pinchStep(0, 100, 30), { level: 0, reference: 30 });
  assert.equal(pinchStep(0, 30, 40).level, 1);
  assert.equal(pinchStep(3, 100, 16).level, 0);
});

test('pinch zoom keeps the world point at the moving midpoint in all four levels', () => {
  const { field, battle } = camera(667, 320);
  const id = 8 * size + 8;
  for (const level of [2, 3, 2, 1, 0, 1]) {
    const from = field.screenPoint(id);
    const to = { x: 330, y: 140 };
    field.zoomAt(level, battle, from, to);
    const actual = field.screenPoint(id);
    assert.equal(field.zoomLevel, level);
    assert.ok(Math.abs(actual.x - to.x) < 2);
    assert.ok(Math.abs(actual.y - to.y) < 2);
  }
  const point = field.screenPoint(id);
  field.zoomAt(field.zoomLevel, battle, point, { x: point.x + 20, y: point.y - 10 });
  assert.ok(Math.abs(field.screenPoint(id).x - point.x - 20) < 2);
  assert.ok(Math.abs(field.screenPoint(id).y - point.y + 10) < 2);
});
