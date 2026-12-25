import { readFile } from 'node:fs/promises';
import { TacticalCamera, cameraSettings, setCameraActive } from '../src/rendering/camera.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Field, zoomLevels, defaultZoomLevel, pinchStep } from '../src/rendering/field.js';
import { Battle, tiles, size, rows } from '../src/core/tactics.js';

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
      for (const id of [0, size - 1, size * (rows - 1), size * rows - 1]) {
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

test('arrival shows each route and tours the pack, bend, extraction and party without spending turns', async () => {
  const { Arrival } = await import('../src/rendering/arrival.js');
  const { idAt, party, pack, bend } = await import('../src/core/meadow-ridge.js');
  const { field, battle } = camera(1280,720);
  const opening = new Arrival();
  const speakers = [], stops = [];
  while (opening.beat) {
    if (opening.line) speakers.push(opening.line[0]);
    if (opening.beat.to) {
      opening.tick(opening.beat.travel);
      stops.push(opening.focus(field.positions));
    }
    field.draw(battle,null,.01,null,opening);
    opening.next();
  }
  assert.deepEqual(stops,[pack,bend,[55,0],party[1].at].map(point => field.positions[idAt(point)]));
  assert.deepEqual(speakers,[0,1,2]);
  assert.equal(battle.turn,1);
  assert.equal(battle.actions,3);
});

test('standing pack tops select their own tile until pickup', async () => {
  const { field, battle } = camera(1280,720);
  const { packId, bonusPackId } = await import('../src/core/tactics.js');
  for (const id of [packId, bonusPackId]) {
    const p = field.screenPoint(id,24);
    assert.equal(field.hit(p.x,p.y,[],battle),id);
    battle.hasPack = battle.hasBonusPack = true;
    assert.notEqual(field.hit(p.x,p.y,[],battle),id);
    battle.hasPack = battle.hasBonusPack = false;
  }
});

test('debris and butterflies use the map transform and bounds across pans and zooms', () => {
  const {field,battle} = camera(1280,800);
  const ctx = field.ctx;
  let x = 0, y = 0, calls = 0;
  const stack = [];
  ctx.save = () => stack.push([x,y]);
  ctx.restore = () => { [x,y] = stack.pop(); };
  ctx.translate = (dx,dy) => { x += dx; y += dy; };
  field.particles.draw = field.butterflies.draw = (_, width, height) => {
    assert.deepEqual([x,y], [field.offsetX,field.offsetY]);
    assert.deepEqual([width,height], [field.land.width,field.land.height]);
    calls++;
  };
  field.draw(battle,null,0,null);
  field.pan(130,-66);
  field.draw(battle,null,0,null);
  field.zoomAt(3,battle,{x:500,y:300});
  field.draw(battle,null,0,null);
  assert.equal(calls,6);
});

test('the camera follows the animated pose with lag only when a path leaves the dead zone', () => {
  const { field, battle } = camera(1280,720);
  field.zoomLevel = 3;
  field.reframe(battle);
  const director = new TacticalCamera(field);
  const start = battle.position;
  const origin = director.current;
  const steps = [start,start+1,start+2,start+3,start+4];
  director.walk(steps.slice(0,2));
  director.tick(.05,battle,{steps, progress:.5});
  assert.deepEqual(director.current, origin);
  director.walk(steps);
  battle.position = steps.at(-1);
  const walk = {steps, progress:.5};
  const pose = field.playerPose(battle,walk);
  const halfway = director.focus(pose);
  director.tick(.05,battle,walk);
  assert.ok(field.panX < origin.x && field.panX > halfway.x);
  const expected = origin.x + (halfway.x-origin.x)*(1-Math.exp(-cameraSettings.followSpeed*.05));
  assert.ok(Math.abs(expected-field.panX)<1e-6);
  for (let i=0;i<40;i++) director.tick(.05,battle,null);
  assert.deepEqual(director.current, director.focus(field.positions[battle.position]));
  assert.equal(director.motion,null);
});

test('human and zombie strikes center both actors but only zoom at levels 3 and 4', () => {
  for (const [width,height] of [[667,320],[1280,720]]) {
    const {field,battle} = camera(width,height);
    const target = battle.units[3];
    target.position = battle.position + 1;
    const director = new TacticalCamera(field);
    for (const level of [0,1,2,3]) {
      for (const enemy of [false,true]) {
        director.reset();
        battle.active = enemy ? target : battle.units[0];
        const victim = enemy ? battle.units[0] : target;
        field.zoomLevel = level;
        field.reframe(battle);
        const before = director.current;
        if (enemy) director.aimEnemy(battle,victim);
        const timing = director.strike(battle,victim,.72);
        const zoom = level < 2 ? 1 : cameraSettings.attackZoom;
        const transition = cameraSettings.attackTransition;
        const hold = cameraSettings.attackHold;
        for (const [time, scale] of [[transition/2,(1+zoom)/2],[transition,zoom],
          [transition+hold*.75,zoom],[transition*1.5+hold,(1+zoom)/2],[timing.end,1]]) {
          timing.elapsed = time;
          director.tick(.016,battle,null);
          assert.equal(field.zoomLevel,level);
          assert.ok(Math.abs(field.attackZoom-scale)<1e-6);
          if (level < 2) assert.ok(!field.canvas.style.transform);
          if (time === transition) {
            const a = field.screenPoint(battle.position, cameraSettings.verticalOffset);
            const b = field.screenPoint(victim.position, cameraSettings.verticalOffset);
            assert.ok(Math.abs((a.x+b.x)/2-width/2)<2);
            assert.ok(Math.abs((a.y+b.y)/2-field.focusY)<2);
          }
        }
        assert.ok(!field.canvas.style.transform);
        if (!enemy) assert.deepEqual(director.current,before);
      }
    }
  }
});

test('enemy walkers stay off camera, share attacks on one survivor and return focus smoothly', () => {
  const {field,battle} = camera(1280,720);
  field.zoomLevel = 3;
  field.reframe(battle);
  const director = new TacticalCamera(field);
  const [first, victim, , a, b] = battle.units;
  victim.position += 10;
  a.position = victim.position + 1;
  b.position = victim.position - 1;
  const original = director.current;
  battle.active = a;
  director.turn(battle);
  director.aimEnemy(battle,null);
  director.tick(.1,battle,null);
  assert.deepEqual(director.current,original);
  director.aimEnemy(battle,victim);
  director.tick(cameraSettings.attackTransition,battle,null);
  const group = director.current;
  assert.notDeepEqual(group,original);
  battle.active = b;
  director.turn(battle);
  director.aimEnemy(battle,victim);
  director.tick(cameraSettings.attackTransition,battle,null);
  assert.deepEqual(director.current,group);
  battle.active = first;
  director.turn(battle);
  director.tick(cameraSettings.turnTransition/2,battle,null);
  assert.equal(field.panX,(group.x+original.x)/2);
  director.tick(cameraSettings.turnTransition/2,battle,null);
  assert.deepEqual(director.current,original);
});

test('manual camera changes cancel a shot and disabled enemy tracking leaves the view untouched', () => {
  const {field,battle} = camera(1280,720);
  field.zoomLevel = 2;
  field.reframe(battle);
  const settings = {...cameraSettings, enemyFollow:false, attackMidpoint:false};
  const director = new TacticalCamera(field,settings);
  const target = battle.units[3];
  const timing = director.strike(battle,target,.72);
  timing.elapsed = settings.attackTransition;
  director.tick(.01,battle,null);
  assert.deepEqual(director.current,director.focus(field.positions[battle.position]));
  assert.ok(field.attackZoom>1);
  director.reset();
  field.pan(50,100);
  director.tick(.05,battle,null);
  assert.equal(field.attackZoom,1);
  const before = director.current;
  battle.active = target;
  director.aimEnemy(battle,battle.units[0]);
  director.strike(battle,battle.units[0],.72);
  director.tick(.35,battle,null);
  assert.deepEqual(director.current,before);
  assert.equal(field.attackZoom,1);
});

test('camera tuning reloads each second, retains valid values and stops with the mission', async t => {
  const defaults = JSON.parse(await readFile(new URL('../src/rendering/camera.json',import.meta.url)));
  const saved = {...cameraSettings};
  const originalLocation = globalThis.location;
  globalThis.location = {hostname:'localhost'};
  t.after(() => {
    setCameraActive(false);
    Object.assign(cameraSettings,saved);
    globalThis.location = originalLocation;
  });
  t.mock.timers.enable({apis:['setTimeout']});
  t.mock.method(console,'warn',()=>{});
  let settings = {...defaults, attackZoom:1.5};
  t.mock.method(globalThis,'fetch',async (url, options) => {
    assert.ok(url.pathname.endsWith('/camera.json'));
    assert.equal(options.cache,'no-store');
    return Response.json(settings);
  });
  const flush = () => new Promise(resolve=>setImmediate(resolve));
  setCameraActive(true);
  await flush();
  assert.equal(cameraSettings.attackZoom,1.5);
  settings = {...defaults,deadZoneWidth:-1};
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(cameraSettings.attackZoom,1.5);
  settings = {...defaults, attackZoom:1.7};
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(cameraSettings.attackZoom,1.7);
  setCameraActive(false);
  t.mock.timers.tick(2000);
  await flush();
  assert.equal(fetch.mock.calls.length,3);
});

test('desktop and landscape phones show the same horizontal span at all four zoom levels', () => {
  // Include a short browser viewport, its fullscreen counterpart and a second phone.
  const devices = [[1911,1041],[820,324],[820,378],[740,295]];
  for (const [width,height] of devices) {
    const {field,battle} = camera(width,height);
    for (const [level,span] of [2368,1776,846,555].entries()) {
      field.zoomLevel = level;
      field.reframe(battle);
      assert.equal(field.canvas.width,span);
      assert.ok(Math.abs(field.canvas.height - height*span/width) <= .5);
      const a = field.screenPoint(battle.position);
      const b = field.screenPoint(battle.position+1);
      assert.ok(Math.abs((b.x-a.x)/width - 28/span) < 1e-6);
      assert.equal(field.hit(a.x,a.y),battle.position);
    }
  }
});

test('the same field can switch missions and hit every warning and edge at all zooms',()=>{
  for (const [width,height] of [[667,320],[1280,720]]) {
    const {field,battle} = camera(width,height);
    const escape = Battle.escape();
    field.zoomLevel = 2;
    field.resize(escape);
    const last = escape.tiles.length - 1;
    const columns = escape.mission.width;
    assert.equal(field.positions.length,escape.tiles.length);
    for (const tile of escape.tiles) {
      const {x,y} = field.screenPoint(tile.id);
      assert.ok(x>0 && x<width && y>0 && y<height);
    }
    for (let i=0; i<zoomLevels.length; i++) {
      field.zoomLevel = i;
      field.reframe(escape);
      for (const id of [0,columns-1,last-columns+1,last,...escape.warnings]) {
        field.centerOn(id);
        const {x,y} = field.screenPoint(id);
        assert.equal(field.hit(x,y,[],escape),id);
      }
      field.draw(escape,null,.05,null);
    }
    field.resize(battle);
    assert.equal(field.positions.length,tiles.length);
  }
});
