import { tiles, size } from './tactics.js';
import { box, oval, surface, randomSequence, treeSprite, rockSprite, zombieSprite, survivor } from './art.js';
import { drawValley } from './valley.js';

const halfWidth = 28;
const rise = 10;
const depth = 25;
const center = halfWidth * size + 8;
const top = 108;
const order = [...tiles].sort((a,b) => a.x + a.y - b.x - b.y);
const grass = ['#83be48', '#92c94c', '#86c448', '#8fc649', '#9dce50'];
const soil = [
  ['#855244','#a66244','#c0804c','#e0a055','#66403d'],
  ['#503545','#663c42','#804748','#985845','#3b2b41'],
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function diamond(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < h; i++) {
    const radius = Math.round(w * (1 - (i + .5) / h));
    ctx.fillRect(x - radius, y + i, radius * 2, 1);
    ctx.fillRect(x - radius, y - i - 1, radius * 2, 1);
  }
}

function cliff(ctx, x, y, h, height, random) {
  // Paint each cliff in strips. All columns share one bottom plane.
  for (let side = 0; side < 2; side++) {
    const colors = soil[side];
    const faceHeight = depth + height * rise;
    for (let u = 0; u < halfWidth; u += 2) {
      const offset = side ? halfWidth - 2 - u : u - halfWidth;
      const a = x + offset;
      const b = y + Math.round((u + 1) * h / halfWidth);
      const lip = Math.floor(random() * 4);
      box(ctx, a, b - 2, 2, faceHeight + 3, '#271e36');
      box(ctx, a, b - 2, 2, faceHeight, colors[0]);
      for (let j = 3; j < faceHeight - 4; j += 4) {
        const shade = random() + (j < 9 ? .21 : j > faceHeight - 12 ? -.45 : 0);
        const index = shade < -.14 ? 4 : shade < .13 ? 0 : shade < .62 ? 1 : shade < .95 ? 2 : 3;
        box(ctx, a, b + j, 2, Math.min(faceHeight - j - 2, 4 + Math.floor(random()*4)), colors[index]);
      }
      if (u === 0 || u === 26) box(ctx, a, b + 2, 2, faceHeight - 4, '#291d3740');
      box(ctx, a, b - 2, 2, lip + 8, colors[4]);
      box(ctx, a, b - 2, 2, lip + 7, side ? '#295440' : '#4c7539');
      box(ctx, a, b - 2, 2, lip + 4, side ? '#40783c' : '#72a938');
    }
  }
}

function landscape(tile, h) {
  const canvas = surface(halfWidth * 2, h * 2 + depth + rise * tile.height + 2);
  const ctx = canvas.getContext('2d');
  const x = halfWidth, y = h;
  const random = randomSequence(1673 * tile.id + 19);
  cliff(ctx, x, y, h, tile.height, random);
  diamond(ctx, x, y, halfWidth, h, '#477c3b');
  diamond(ctx, x, y - 1, halfWidth - 1, h - 1, '#b4d851');
  const shade = (tile.x + tile.y) % 2 ? 1 : 0;
  diamond(ctx, x, y, halfWidth - 2, h - 1, grass[shade + Math.floor(random() * 2.8)]);
  for (let i = 0; i < 23; i++) {
    const dx = Math.floor(random() * 40) - 20;
    const dy = Math.floor((random() * 2 - 1) * (h - 4) * (1 - Math.abs(dx) / 23));
    const color = random() < .5 ? '#528e3966' : '#d6ea636e';
    box(ctx, x + dx, y + dy, random() < .4 ? 3 : 2, 1, color);
  }
  if (tile.object) return canvas;
  const flowers = (tile.id * 29 % 13) < 3;
  const tuftCount = flowers ? 3 : random() < .48 ? 1 : 0;
  const color = ['#fffbe6','#ffb34b','#ffe254'][tile.id % 3];
  for (let i = 0; i < tuftCount; i++) {
    const tx = x + Math.round(random() * 22 - 11);
    const ty = y + Math.round(random() * 10 - 5);
    box(ctx, tx - 2, ty, 5, 1, '#769f39');
    box(ctx, tx - 2, ty - 2, 1, 2, '#558a32');
    box(ctx, tx, ty - 4, 1, 4, '#458039');
    box(ctx, tx + 1, ty - 2, 2, 1, '#c4de4c');
    if (flowers) {
      box(ctx, tx - 1, ty - 5, 3, 2, color);
      box(ctx, tx, ty - 5, 1, 1, '#ffdf5e');
    }
  }
  return canvas;
}

function pointer(ctx, x, y, color) {
  for (let i = 0; i < 8; i++) box(ctx, x - 8 + i, y + i, 16 - i * 2, 1, '#231d35');
  for (let i = 0; i < 5; i++) box(ctx, x - 5 + i, y + i + 1, 10 - i * 2, 1, color);
  box(ctx, x - 5, y + 1, 10, 1, '#fff5d9');
}

function ring(ctx, x, y, color) {
  oval(ctx, x, y, 15, 6, '#181936a0');
  oval(ctx, x, y, 13, 5, color);
  oval(ctx, x, y, 11, 4, '#252440');
}

export class Field {
  constructor(canvas, backdrop) {
    this.canvas = canvas;
    this.backdrop = backdrop;
    this.ctx = canvas.getContext('2d');
    this.zoomed = false;
    this.rock = rockSprite();
    this.trees = [treeSprite(0), treeSprite(1)];
    this.hover = null;
    this.tick = 0;
  }

  resize(battle) {
    drawValley(this.backdrop);
    const { clientWidth: width, clientHeight: height } = this.canvas;
    // Steepen the projection on narrow screens to give fingers taller targets.
    this.h = Math.round(clamp(21 - 5 * width / height, 14, 19));
    this.positions = tiles.map(tile => ({
      x: center + (tile.x - tile.y) * halfWidth,
      y: top + (tile.x + tile.y) * this.h - tile.height * rise,
    }));
    this.worldHeight = top + (size * 2 - 1) * this.h + depth + 4;
    this.land = surface(center * 2, this.worldHeight);
    this.columns = order.map(tile => landscape(tile, this.h));
    this.lastPaint = null;
    this.reframe(battle);
  }

  reframe(battle) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const short = height < 501;
    const topSpace = short ? 0 : width < 800 ? 65 : 15;
    const bottomSpace = short ? 49 : width < 801 ? 110 : 89;
    const available = Math.max(height * .60, height - topSpace - bottomSpace);
    const fit = Math.min(width / this.land.width, available / this.worldHeight);
    const scale = fit * (this.zoomed ? 2.1 : 1);
    this.canvas.width = Math.round(width / scale);
    this.canvas.height = Math.round(height / scale);
    this.baseX = (this.canvas.width - this.land.width) / 2;
    this.baseY = (this.canvas.height - this.land.height + (topSpace - bottomSpace) / scale) / 2;
    this.panLimitX = Math.max(0, -this.baseX);
    this.panLimitY = Math.max(0, (this.land.height - available / scale) / 2);
    this.panX = this.panY = 0;
    this.ctx.imageSmoothingEnabled = false;
    this.hover = null;
    this.centerOn(battle.position);
    this.canvas.style.cursor = this.zoomed ? 'grab' : 'pointer';
  }

  centerOn(id) {
    if (this.zoomed) {
      const point = this.positions[id];
      this.pan(this.land.width / 2 - point.x, this.land.height / 2 - point.y + 12);
    }
  }

  pan(x, y) {
    this.panX = clamp(x, -this.panLimitX, this.panLimitX);
    this.panY = clamp(y, -this.panLimitY, this.panLimitY);
  }

  get offsetX() { return Math.round(this.baseX + this.panX); }
  get offsetY() { return Math.round(this.baseY + this.panY); }

  hit(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * this.canvas.width / rect.width - this.offsetX;
    const y = (clientY - rect.top) * this.canvas.height / rect.height - this.offsetY;
    // Match the visible top face, even where a high tile hides a lower one.
    for (let i = order.length - 1; i >= 0; i--) {
      const tile = order[i], p = this.positions[tile.id];
      if (Math.abs(x - p.x) / halfWidth + Math.abs(y - p.y) / this.h <= 1) return tile.id;
    }
    return null;
  }

  // Bake terrain and movement highlights in the same depth order. A higher
  // foreground tile must cover the edge of the highlighted tile behind it.
  paintTerrain(battle) {
    const ctx = this.land.getContext('2d');
    const h = this.h;
    ctx.clearRect(0, 0, this.land.width, this.land.height);
    for (const [index, tile] of order.entries()) {
      const id = tile.id;
      const { x, y } = this.positions[id];
      ctx.drawImage(this.columns[index], x - halfWidth, y - h);
      if (tile.object) {
        const tree = tile.object === 'tree';
        oval(ctx, x + 4, y, tree ? 18 : 15, tree ? 7 : 6, '#29423262');
        oval(ctx, x + 1, y, 12, 4, '#1936335c');
      }
      if (battle.active.enemy || battle.moved || !battle.routes.has(id)) continue;
      if (battle.target === id) {
        diamond(ctx, x, y, 28, h, '#442c38');
        diamond(ctx, x, y, 26, h - 1, '#fff6ad');
        diamond(ctx, x, y, 22, h - 3, '#ffbd40');
      } else {
        const hot = this.hover === id;
        diamond(ctx, x, y, 27, h, '#19689795');
        diamond(ctx, x, y, 26, h - 1, hot ? '#fffae4' : '#79eef7');
        diamond(ctx, x, y, hot ? 21 : 24, h - (hot ? 4 : 2), hot ? '#75d8ef' : '#349fcd');
        for (let i = 0; i < 9; i++) {
          const dx = (i * 17 + id * 7) % 27 - 14;
          const dy = (i * 5 + id * 13) % 9 - 4;
          box(ctx, x + dx, y + dy, 2, 1, '#65c5dc88');
        }
      }
    }
  }

  drawTiles(battle) {
    const ctx = this.ctx;
    const key = [battle.turn, battle.position, battle.moved, battle.target, this.hover].join(':');
    if (key !== this.lastPaint) {
      this.paintTerrain(battle);
      this.lastPaint = key;
    }
    ctx.drawImage(this.land, 0, 0);
    if (battle.path) {
      let from = this.positions[battle.position];
      for (const id of battle.path) {
        const dest = this.positions[id];
        for (let i = 1; i <= 4; i++) {
          const x = from.x + (dest.x - from.x) * i / 4;
          const y = from.y + (dest.y - from.y) * i / 4;
          box(ctx, x - 2, y - 1, 5, 4, '#633a32');
          box(ctx, x - 1, y - 1, 3, 3, '#ffed86');
        }
        from = dest;
      }
      pointer(ctx, from.x, from.y - 16 + Math.round(2 * Math.sin(this.tick * 5)), '#ffbe3b');
    }
  }

  playerPose(battle, walk) {
    if (!walk) return { ...this.positions[battle.position], direction: battle.facing, lift: 0, step: 0 };
    const frame = Math.floor(walk.progress);
    const a = this.positions[walk.steps[frame]], b = this.positions[walk.steps[frame + 1]];
    const t = walk.progress - frame;
    return {
      x: Math.round(a.x + (b.x - a.x) * t),
      y: Math.round(a.y + (b.y - a.y) * t),
      lift: Math.round(Math.sin(t * Math.PI) * (tiles[walk.steps[frame]].height !== tiles[walk.steps[frame+1]].height ? 7 : 3)),
      step: Math.round(3 * Math.sin(walk.progress * Math.PI)),
      direction: Math.sign(b.x - a.x),
      away: b.y < a.y,
    };
  }

  draw(battle, walk, dt) {
    const ctx = this.ctx, canvas = this.canvas;
    this.tick += dt;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 32; i++) {
      const x = ((i * 127 + this.tick * 3) % canvas.width);
      const y = (.42 + .54 * (i * 47 % 113) / 113) * canvas.height + Math.sin(this.tick + i) * 5;
      if (Math.sin(this.tick * 1.5 + i) > .15) box(ctx, x, y, 1, 1, '#ffec8db5');
    }
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    this.drawTiles(battle);
    const player = this.playerPose(battle, walk);
    const actors = battle.units.map(unit => ({
      ...(unit === battle.active ? player : this.positions[unit.position]), unit,
    }));
    const target = this.positions[battle.target ?? this.hover];
    const props = tiles.filter(t => t.object).map(tile => ({ ...this.positions[tile.id], tile }));
    props.push(...actors);
    props.sort((a,b) => a.y - b.y);
    for (const prop of props) {
      const { x, y, tile, unit, lift = 0, step = 0, away = false } = prop;
      if (unit) {
        const direction = prop.direction ?? unit.facing;
        ring(ctx, x, y, unit.enemy ? '#ff7565' : unit === battle.active ? '#8dfaff' : '#e2e7f8');
        if (unit.enemy) zombieSprite(ctx, x, y - lift, direction, step, 0, true);
        else survivor(ctx, x, y - lift, direction, away, step, this.tick, unit === battle.units[1]);
      } else {
        const tree = tile.object === 'tree';
        const obstacle = tree ? this.trees[tile.id % 2] : this.rock;
        const overlaps = [...actors, target].some(p => p && p.y < y && y - p.y < obstacle.height &&
          Math.abs(p.x - x) < obstacle.width / 2 + 9);
        if (overlaps) ctx.globalAlpha = .35;
        ctx.drawImage(obstacle, x - obstacle.width / 2, y - obstacle.height + 7);
        ctx.globalAlpha = 1;
      }
    }
    for (const actor of actors) {
      if (actor.unit.enemy && actor.unit !== battle.active) pointer(ctx, actor.x, actor.y - 48, '#ff5d65');
    }
    if (!walk || battle.active.enemy) pointer(ctx, player.x, player.y - 49 + Math.round(Math.sin(this.tick * 4) * 2), '#c1f765');
    ctx.restore();
  }
}
