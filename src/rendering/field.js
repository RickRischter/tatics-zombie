import { houseTile, houseEdges } from '../art/objects/house.js';
import { Termites, attackPose, drawStrike } from './animations.js';
import { cameraSettings, contact } from './camera.js';
import { drawTallGrass, grassRevision } from '../art/objects/tall-grass.js';
import { Butterflies } from "./butterflies.js";
import { bend, treePose, WindParticles } from './wind.js';
import { dirtTile, sparseTree, fence, backpack, termiteMound } from '../art/objects/ridge.js';
import { sweatDrops } from '../core/fatigue.js';
import { box, oval, surface, randomSequence, treeSprite, rockSprite, zombieSprite, zombieLook, zombieSway, survivor, drawSweat } from '../art/index.js';
import { drawValley } from './valley.js';

// Keep the two original levels and add a wider overview and close-up.
export const zoomLevels = Object.freeze([.75, 1, 2.1, 3.2]);
export const defaultZoomLevel = 1;
// Match the horizontal framing of the 1911 × 1041 desktop reference at 2/4.
// Browser bars and HUD margins affect vertical composition only.
const referenceViewWidth = 1776;

// Each 25% change in finger separation moves one discrete zoom step.
// Keep the remaining separation change so a large pinch can cross several steps.
export function pinchStep(level, reference, distance) {
  const factor = 1.25;
  distance = Math.max(16, distance);
  reference = Math.max(16, reference);
  while (level < zoomLevels.length - 1 && distance >= reference * factor) {
    level++;
    reference *= factor;
  }
  while (level > 0 && distance <= reference / factor) {
    level--;
    reference /= factor;
  }
  // At either limit, discard excess motion so reversing works immediately.
  if ((level === 0 && distance < reference) || (level === zoomLevels.length - 1 && distance > reference)) {
    reference = distance;
  }
  return { level, reference };
}

const halfWidth = 28;
const rise = 10;
const depth = 25;
const top = 184;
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

function landscape(tile, h, tileAt) {
  const canvas = surface(halfWidth * 2, h * 2 + depth + rise * tile.height + 2);
  const ctx = canvas.getContext('2d');
  const x = halfWidth, y = h;
  const random = randomSequence(1673 * tile.id + 19);
  cliff(ctx, x, y, h, tile.height, random);
  if (tile.object === 'ridge') {
    diamond(ctx,x,y,halfWidth,h,'#524759');
    diamond(ctx,x,y,halfWidth-1,h-1,'#aea59a');
    diamond(ctx,x,y,halfWidth-2,h-2,random()<.5 ? '#837c7a' : '#777277');
    for (let i=0;i<16;i++) {
      const dx = random()*34-17, dy = (random()-.5)*(h-3);
      const w = Math.floor(2+random()*6);
      box(ctx,x+dx-2,y+dy,w,2,'#57505c');
      box(ctx,x+dx-2,y+dy-1,w-1,1,'#c3baa0');
    }
    return canvas;
  }
  if (tile.dirt) {
    const {x,y} = tile;
    const neighbors = [tileAt(x-1,y),tileAt(x+1,y),tileAt(x,y-1),tileAt(x,y+1)];
    dirtTile(ctx, tile, h, random, neighbors.map(t => !t || t.dirt));
    return canvas;
  }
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
  if (tile.tall || tile.object) return canvas;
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

function brackets(ctx, x, y, color) {
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    const a = x + dx * 14, b = y - 17 + dy * 21;
    box(ctx, a - (dx > 0 ? 5 : 1), b - 1, 8, 4, '#211936');
    box(ctx, a - 1, b - (dy > 0 ? 5 : 1), 4, 8, '#211936');
    box(ctx, a - (dx > 0 ? 4 : 0), b, 6, 2, color);
    box(ctx, a, b - (dy > 0 ? 4 : 0), 2, 6, color);
  }
}

function threat(ctx, from, to) {
  const y = Math.min(from.y, to.y) - 58;
  for (const [color, width] of [['#211936', 7], ['#ff7565', 3]]) {
    const r = Math.floor(width / 2);
    box(ctx, from.x - r, y, width, from.y - y - 41, color);
    box(ctx, Math.min(from.x, to.x) - r, y - r, Math.abs(to.x - from.x) + width, width, color);
    box(ctx, to.x - r, y, width, to.y - y - 50, color);
  }
  pointer(ctx, to.x, to.y - 51, '#ff7565');
}

export class Field {
  constructor(canvas, backdrop) {
    this.canvas = canvas;
    this.backdrop = backdrop;
    this.ctx = canvas.getContext('2d');
    this.zoomLevel = defaultZoomLevel;
    this.attackZoom = 1;
    const variants = draw => [0,1,2,3].map(i => draw(i));
    this.scenery = {
      rock: variants(rockSprite), sparse: variants(sparseTree),
      tree: variants(treeSprite), mound: [termiteMound()],
    };
    this.hover = null;
    this.ghostSprites = new Map();
    this.cloud = surface(30,18);
    const layer = this.cloud.getContext('2d');
    const puffs = [[7,11,6],[15,8,8],[23,11,6]];
    for (const [x,y,r] of puffs) oval(layer,x,y,r,r-1,'#382e52');
    for (const [x,y,r] of puffs) oval(layer,x,y,r-2,r-3,'#c8bfe2');
    for (const [x,y,r] of puffs) oval(layer,x,y-2,r-2,r-4,'#fff9ec');
    this.tick = 0;
    this.termites = new Termites();
    this.particles = new WindParticles();
    this.butterflies = new Butterflies();
  }

  resize(battle) {
    drawValley(this.backdrop);
    const { clientWidth: width, clientHeight: height } = this.canvas;
    // Steepen the projection on narrow screens to give fingers taller targets.
    this.h = Math.round(clamp(21 - 5 * width / height, 14, 19));
    const {width:size, rows, tiles, tileAt} = battle.mission;
    const center = halfWidth * rows + 8;
    const worldWidth = halfWidth * (size + rows) + 16;
    this.positions = tiles.map(tile => ({
      x: center + (tile.x - tile.y) * halfWidth,
      y: top + (tile.x + tile.y) * this.h - tile.height * rise,
    }));
    this.worldHeight = top + (size + rows - 1) * this.h + depth + 4;
    if (this.land?.height !== this.worldHeight || this.mission !== battle.mission) {
      this.mission = battle.mission;
      this.order = [...tiles].sort((a,b) => a.x+a.y-b.x-b.y);
      this.sceneryTiles = this.mission.indoor ? [] : tiles.filter(t => t.object && t.object !== 'ridge');
      this.exits = tiles.filter(t => t.exit);
      this.land = surface(worldWidth, this.worldHeight);
      const cache = new Map();
      this.columns = this.order.map(tile => {
        if (this.mission.indoor) return houseTile(tile,this.h);
        if (tile.dirt) return landscape(tile, this.h, tileAt);
        const key = [tile.height,tile.tall,tile.object,tile.id%17].join(':');
        if (!cache.has(key)) cache.set(key,landscape(tile,this.h));
        return cache.get(key);
      });
    }
    this.lastPaint = null;
    this.reframe(battle);
  }

  reframe(battle) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const short = height < 501;
    const topSpace = short ? 0 : width < 800 ? 65 : 15;
    const bottomSpace = short ? 49 : width < 801 ? 110 : 89;
    const available = Math.max(height * .60, height - topSpace - bottomSpace);
    this.canvas.width = Math.round(referenceViewWidth / zoomLevels[this.zoomLevel]);
    if (this.mission.overview) {
      // Leave room for the top controls, dialogue, and action panel.
      const usable = Math.max(height*.54, height - (short ? 139 : 195));
      const fit = Math.max(this.land.width*1.18, (this.worldHeight-top+44)*width/usable);
      this.canvas.width = Math.round(fit * [1.4,1.18,1,.64][this.zoomLevel]);
    }
    const scale = width / this.canvas.width;
    this.canvas.height = Math.round(height / scale);
    this.playHeight = available / scale;
    this.focusY = (height + topSpace - bottomSpace) / 2;
    this.canvas.style.transformOrigin = '50% ' + this.focusY + 'px';
    this.baseX = (this.canvas.width - this.land.width) / 2;
    this.baseY = (this.canvas.height - this.land.height + (topSpace - bottomSpace) / scale) / 2;
    // Allow any tile to reach the middle of the usable viewport, plus
    // some overscroll, instead of stopping as soon as a map edge is visible.
    // The extra room keeps corner units clear of fixed HUD panels.
    const marginX = Math.min(halfWidth * 2, this.canvas.width * .12);
    const marginY = Math.min(halfWidth * 2, this.canvas.height * .12);
    this.panLimitX = Math.max(...this.positions.map(p => Math.abs(this.land.width / 2 - p.x))) + marginX;
    this.panLimitY = Math.max(...this.positions.map(p => Math.abs(this.land.height / 2 - p.y + cameraSettings.verticalOffset))) + marginY;
    this.panX = this.panY = 0;
    this.ctx.imageSmoothingEnabled = false;
    this.hover = null;
    if (this.mission.overview && this.zoomLevel <= 2) this.overview();
    else this.centerOn(battle.position);
    this.canvas.style.cursor = 'grab';
  }

  overview() {
    const mid = (top - 42 + this.worldHeight) / 2;
    const short = this.canvas.clientHeight < 501;
    const offset = (short ? 10 : 24) * this.canvas.width / this.canvas.clientWidth;
    this.pan(0,this.land.height/2 - mid + offset);
  }

  centerOn(id) {
    const point = this.positions[id];
    this.pan(this.land.width / 2 - point.x, this.land.height / 2 - point.y + cameraSettings.verticalOffset);
  }

  pan(x, y) {
    this.panX = clamp(x, -this.panLimitX, this.panLimitX);
    this.panY = clamp(y, -this.panLimitY, this.panLimitY);
  }

  get offsetX() { return Math.round(this.baseX + this.panX); }
  get offsetY() { return Math.round(this.baseY + this.panY); }

  // Scale the composed pixel grid around the playable area. This never changes
  // the four manual zoom levels, canvas resolution or saved camera settings.
  setAttackZoom(value) {
    if (this.attackZoom === value) return;
    this.attackZoom = value;
    this.canvas.style.transform = value === 1 ? '' : 'scale(' + value + ')';
  }

  screenPoint(id, lift = 0) {
    const point = this.positions[id];
    const x = (point.x + this.offsetX) * this.canvas.clientWidth / this.canvas.width;
    const y = (point.y + this.offsetY - lift) * this.canvas.clientHeight / this.canvas.height;
    const cx = this.canvas.clientWidth / 2;
    return {
      x: cx + (x - cx) * this.attackZoom,
      y: this.focusY + (y - this.focusY) * this.attackZoom,
    };
  }

  // Keep the same world point beneath a moving pinch midpoint.
  zoomAt(level, battle, from, to = from) {
    let rect = this.canvas.getBoundingClientRect();
    const worldX = (from.x - rect.left) * this.canvas.width / rect.width - this.baseX - this.panX;
    const worldY = (from.y - rect.top) * this.canvas.height / rect.height - this.baseY - this.panY;
    if (this.attackZoom !== 1) {
      this.setAttackZoom(1);
      rect = this.canvas.getBoundingClientRect();
    }
    if (level !== this.zoomLevel) {
      this.zoomLevel = level;
      this.reframe(battle);
    }
    this.pan(
      (to.x - rect.left) * this.canvas.width / rect.width - worldX - this.baseX,
      (to.y - rect.top) * this.canvas.height / rect.height - worldY - this.baseY,
    );
    this.hover = null;
  }

  hit(clientX, clientY, targets = [], battle) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * this.canvas.width / rect.width - this.offsetX;
    const y = (clientY - rect.top) * this.canvas.height / rect.height - this.offsetY;
    // A tap on a zombie's head can land several tiles behind its feet.
    let best = null, distance = Infinity;
    for (const unit of targets) {
      const p = this.positions[unit.position], dx = Math.abs(x - p.x), dy = p.y - y;
      if (dx > 12 || dy < -4 || dy > 35) continue;
      const score = Math.min(Math.abs(dy), Math.abs(dy - 19));
      if (score < distance) { best = unit.position; distance = score; }
    }
    if (best !== null) return best;
    if (battle?.mission.packId != null) {
      const {packId, bonusPackId} = battle.mission;
      for (const id of [packId, bonusPackId]) {
        if (id === packId ? battle.hasPack : battle.hasBonusPack) continue;
        const p = this.positions[id];
        const shift = battle.living.some(unit => unit.position === id) ? 14 : 0;
        if (x >= p.x-11 && x <= p.x+shift+11 && y >= p.y-30 && y <= p.y) return id;
      }
    }
    // Match the visible top face, even where a high tile hides a lower one.
    for (let i = this.order.length - 1; i >= 0; i--) {
      const tile = this.order[i], p = this.positions[tile.id];
      if (Math.abs(x - p.x) / halfWidth + Math.abs(y - p.y) / this.h <= 1) return tile.id;
    }
    return null;
  }

  // Bake terrain and movement highlights in the same depth order. A higher
  // foreground tile must cover the edge of the highlighted tile behind it.
  paintTerrain(battle, effect) {
    const ctx = this.land.getContext('2d');
    const h = this.h;
    const targets = new Set(battle.targets.map(u => u.position));
    const aim = effect?.impactId ?? battle.forecast?.target.position;
    // Keep an overscan border for camera glides without repainting the full ridge.
    const left = -this.offsetX - 180, top = -this.offsetY - 130;
    const right = left + this.canvas.width + 360, bottom = top + this.canvas.height + 260;
    this.painted = { left, top, right, bottom };
    ctx.clearRect(left, top, right-left, bottom-top);
    for (const [index, tile] of this.order.entries()) {
      const id = tile.id;
      const { x, y } = this.positions[id];
      if (x + halfWidth < left || x - halfWidth > right ||
          y - 72 > bottom || y + this.columns[index].height < top) continue;
      if (battle.mission.indoor) {
        if (tile.object) continue;
        houseEdges(ctx,tile,x,y,h,battle.tileAt);
      }
      ctx.drawImage(this.columns[index], x - halfWidth, y - h);
      if (tile.tall) drawTallGrass(ctx,tile,x,y,h,this.grassBend);
      if (tile.object && tile.object !== 'ridge') {
        const tree = tile.object === 'tree';
        oval(ctx, x + 4, y, tree ? 18 : 15, tree ? 7 : 6, '#29423262');
        oval(ctx, x + 1, y, 12, 4, '#1936335c');
      }
      if (tile.exit) {
        diamond(ctx,x,y,27,h,'#baff68');
        diamond(ctx,x,y,24,h-2,'#4f8a48');
      }
      if (this.arrival || (tile.exit && battle.target !== id && aim !== id)) continue;
      if (id === aim || (!battle.active.enemy && targets.has(id))) {
        const gold = id === aim && !battle.active.enemy;
        diamond(ctx, x, y, 28, h, '#5a2539');
        diamond(ctx, x, y, 26, h - 1, gold ? '#fff6b2' : '#ffd3bd');
        diamond(ctx, x, y, 23, h - 3, gold ? '#ffba39' : '#df4746');
        continue;
      }
      if (aim !== undefined || battle.active.enemy || !battle.routes.has(id)) continue;
      if (battle.target === id) {
        diamond(ctx, x, y, 28, h, '#442c38');
        diamond(ctx, x, y, 26, h - 1, '#fff6ad');
        diamond(ctx, x, y, 22, h - 3, '#ffbd40');
      } else {
        const hot = this.hover === id;
        diamond(ctx, x, y, 27, h, '#19689795');
        diamond(ctx, x, y, 26, h - 1, hot ? '#fffae4' : '#79eef7');
        diamond(ctx, x, y, hot ? 21 : 24, h - (hot ? 4 : 2), hot ? '#75d8ef' : battle.mission.indoor ? '#349fcdb0' : '#349fcd');
        for (let i = 0; i < 9; i++) {
          const dx = (i * 17 + id * 7) % 27 - 14;
          const dy = (i * 5 + id * 13) % 9 - 4;
          box(ctx, x + dx, y + dy, 2, 1, '#65c5dc88');
        }
      }
    }
  }

  drawTiles(battle, effect) {
    const ctx = this.ctx;
    this.grassBend = bend('grassBendPx');
    const key = [grassRevision, this.grassBend, !!this.arrival, battle.turn, battle.active.name, battle.position, battle.actions, battle.active.stamina, battle.units.length, battle.target, effect?.impactId, this.hover].join(':');
    const bounds = this.painted;
    if (key !== this.lastPaint || !bounds || -this.offsetX < bounds.left || -this.offsetY < bounds.top ||
        this.canvas.width - this.offsetX > bounds.right || this.canvas.height - this.offsetY > bounds.bottom) {
      this.paintTerrain(battle, effect);
      this.lastPaint = key;
    }
    const x0 = Math.max(0,-this.offsetX), y0 = Math.max(0,-this.offsetY);
    const w = Math.min(this.land.width,this.canvas.width-this.offsetX)-x0;
    const height = Math.min(this.land.height,this.canvas.height-this.offsetY)-y0;
    if (w>0 && height>0) ctx.drawImage(this.land,x0,y0,w,height,x0,y0,w,height);
    for (const tile of this.exits) {
      const {x,y} = this.positions[tile.id];
      const down = battle.mission.id === 'finns-escape' || battle.mission.triggerId;
      for (let i=0;i<8;i++) {
        const dy = down ? i-4 : 4-i;
        box(ctx,x-8+i*2,y+dy+1,4,3,'#243b33');
        box(ctx,x-8+i*2,y+dy,4,2,'#cbff74');
      }
      box(ctx,x+4,y+(down ? -4 : -3),4,9,'#cbff74');
      box(ctx,x-5,y+(down ? 3 : -4),13,3,'#cbff74');
    }
    for (const id of battle.warnings) this.drawCloud(id,1);
    for (const unit of battle.emerging) this.drawCloud(unit.position,1-this.emergence);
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
    }
  }

  emergence = 0;
  reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

  drawCloud(id, opacity) {
    const ctx = this.ctx, {x,y} = this.positions[id];
    const pulse = this.reducedMotion?.matches ? .65 : .5 + .5*Math.sin(this.tick*2*Math.PI/1.4);
    ctx.save();
    ctx.globalAlpha = opacity*.8;
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      for (let i=0;i<12;i++) box(ctx,x+dx*(24-i*2)-1,y+dy*i-1,3,2,'#fff2c3');
    }
    oval(ctx,x,y+2,13,4,'#27234180');
    ctx.globalAlpha = opacity*(.30+.45*pulse);
    ctx.drawImage(this.cloud,x-15,y-16-Math.round(3*pulse));
    ctx.restore();
  }

  drawMovementStops(battle) {
    const ctx = this.ctx;
    for (const [index,id] of battle.movementStops.entries()) {
      const {x,y} = this.positions[id];
      const from = this.positions[battle.path[battle.path.indexOf(id)-1] ?? battle.position];
      const direction = Math.sign(x-from.x), away = y < from.y;
      const key = [battle.active.name,direction,away].join(':');
      if (!this.ghostSprites.has(key)) {
        // Tint the complete sprite so overlapping pixels stay equally transparent.
        const ghost = surface(36,40), layer = ghost.getContext('2d');
        survivor(layer,18,40,direction,away,0,0,battle.active.name);
        layer.globalCompositeOperation = 'source-atop';
        box(layer,0,0,36,40,'#9cffff70');
        layer.globalCompositeOperation = 'source-over';
        this.ghostSprites.set(key,ghost);
      }
      ring(ctx,x,y,'#ffda65');
      ctx.globalAlpha = .82;
      ctx.drawImage(this.ghostSprites.get(key),x-18,y-40);
      ctx.globalAlpha = 1;
      ctx.save();
      box(ctx,x-6,y-51,12,12,'#211936');
      ctx.fillStyle = '#ffdf72';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(index+1),x,y-41);
      ctx.restore();
    }
  }

  playerPose(battle, walk) {
    return this.walkPose(battle.active,walk);
  }

  walkPose(unit, walk) {
    if (walk?.motions) walk = walk.motions.get(unit);
    if (!walk || walk.progress >= walk.steps.length - 1) {
      return { ...this.positions[unit.position], direction: unit.facing, lift: 0, step: 0 };
    }
    const frame = Math.floor(walk.progress);
    const a = this.positions[walk.steps[frame]], b = this.positions[walk.steps[frame + 1]];
    const t = walk.progress - frame;
    return {
      x: Math.round(a.x + (b.x - a.x) * t),
      y: Math.round(a.y + (b.y - a.y) * t),
      lift: Math.round(Math.sin(t * Math.PI) * (this.mission.tiles[walk.steps[frame]].height !== this.mission.tiles[walk.steps[frame+1]].height ? 7 : 3)),
      step: Math.round(3 * Math.sin(walk.progress * Math.PI)),
      direction: Math.sign(b.x - a.x),
      away: b.y < a.y,
    };
  }

  draw(battle, walk, dt, effect, arrival = null) {
    this.arrival = arrival;
    const ctx = this.ctx, canvas = this.canvas;
    this.tick += dt;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (battle.mission.indoor) box(ctx,0,0,canvas.width,canvas.height,'#211d30');
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    const { width, height } = this.land;
    for (let i = 0; i < 32; i++) {
      const x = ((i * 127 + this.tick * 3) % width);
      const y = (.42 + .54 * (i * 47 % 113) / 113) * height + Math.sin(this.tick + i) * 5;
      if (Math.sin(this.tick * 1.5 + i) > .15) box(ctx, x, y, 1, 1, '#ffec8db5');
    }
    this.drawTiles(battle, effect);
    const player = this.playerPose(battle, walk);
    const victim = effect?.target ?? battle.forecast?.target;
    const impact = victim && this.positions[effect?.impactId ?? victim.position];
    const visible = battle.living;
    if (effect && !effect.after && !visible.includes(victim)) visible.push(victim);
    if (effect && !battle.active.hp) visible.push(battle.active);
    const actors = [];
    for (const unit of visible) {
      const pose = arrival?.pose(battle.units.indexOf(unit), this.positions);
      if (pose === null) continue;
      actors.push({ ...(pose ?? (walk?.motions?.has(unit) ? this.walkPose(unit,walk) : unit === battle.active ? player : this.positions[unit.position])), unit });
    }
    const pose = effect && attackPose(effect);
    if (effect) {
      const dx = impact.x - player.x, dy = impact.y - player.y;
      const { lunge, recoil } = pose;
      for (const actor of actors) {
        const origin = actor.unit === effect.offense?.second ? this.positions[effect.offense.displacement[0]] :
          actor.unit === victim && victim.position !== effect.impactId ? impact : null;
        if (origin) {
          const slide = clamp((effect.progress-contact)/.34,0,1);
          actor.x = Math.round(origin.x + (actor.x-origin.x)*slide);
          actor.y = Math.round(origin.y + (actor.y-origin.y)*slide);
        }
        const shift = actor.unit === battle.active ? lunge : actor.unit === victim ? recoil : 0;
        actor.x += Math.round(dx * shift);
        actor.y += Math.round(dy * shift);
      }
    }
    const target = this.positions[this.cursor ?? battle.target ?? this.hover];
    const props = [];
    for (const tile of this.sceneryTiles) {
      const {x,y} = this.positions[tile.id];
      if (x+this.offsetX < -64 || x+this.offsetX > canvas.width+64 ||
          y+this.offsetY < -40 || y+this.offsetY > canvas.height+120) continue;
      props.push({x,y,tile});
    }
    const {packId, bonusPackId, tileAt} = battle.mission;
    if (packId != null && !battle.hasPack) props.push({ ...this.positions[packId], pack: true });
    if (bonusPackId != null && !battle.hasBonusPack) {
      props.push({ ...this.positions[bonusPackId], pack: true, bonus: true });
    }
    props.push(...actors);
    props.sort((a,b) => a.y - b.y);
    for (const prop of props) {
      const { x, y, tile, unit, lift = 0, step = 0, away = false } = prop;
      if (prop.pack) {
        // Keep the pack visible beneath a survivor until the pickup action.
        const occupied = actors.some(a => a.x === x && a.y === y);
        backpack(ctx,x+(occupied ? 14 : 0),y,prop.bonus);
        pointer(ctx,x+(occupied ? 14 : 0),y-42+Math.round(2*Math.sin(this.tick*4)),prop.bonus ? '#80eaff' : '#ffd16b');
        continue;
      }
      if (unit) {
        if (battle.emerging.includes(unit)) ctx.globalAlpha = this.emergence;
        if (victim && unit !== victim && unit !== battle.active) ctx.globalAlpha = .59;
        if (effect && !unit.hp) ctx.globalAlpha = clamp((.89 - effect.progress) * 2.5, 0, 1);
        const direction = prop.direction ?? unit.facing;
        ring(ctx, x, y, unit === victim ? '#ffdc61' : unit.enemy ? '#ff7565' : unit === battle.active ? '#8dfaff' : '#e2e7f8');
        if (unit.enemy) {
          const idle = !step && !lift && !(walk?.motions ? walk.motions.has(unit) : walk && unit === battle.active) && !effect;
          const look = zombieLook(unit);
          const sway = idle ? zombieSway(look,this.tick) : 0;
          const attacking = effect && unit === battle.active;
          const bite = attacking && effect.attack.kind === 'bite';
          const lean = bite ? Math.round(pose.reach * clamp(impact.y-y, -4, 5)) : 0;
          zombieSprite(ctx, x, y - lift, direction, step, lean, true,
            bite ? pose.reach*3 : sway, bite ? pose.jaw : 0, attacking, look);
        }
        else {
          const picking = unit === battle.active && this.pickup != null;
          const crouch = picking ? Math.sin(this.pickup*Math.PI) : 0;
          survivor(ctx, x + Math.round(5*crouch), y - lift + Math.round(6*crouch),
            direction, away, step, this.tick, unit.name);
          if (picking) {
            ctx.globalAlpha = Math.min(1,(1-this.pickup)*2);
            backpack(ctx,x+14,y-Math.round(32*this.pickup),unit.position === bonusPackId);
          }
        }
        ctx.globalAlpha = 1;
      } else {
        if (tile.object === 'fence') {
          const next = [tileAt(tile.x+1,tile.y), tileAt(tile.x,tile.y-1), tileAt(tile.x+1,tile.y-1)]
            .find(t => t?.object === 'fence');
          fence(ctx,x,y,next ? this.positions[next.id] : null,tile.id);
          continue;
        }
        const variants = this.scenery[tile.object];
        const obstacle = variants[(tile.x + tile.y*3) % variants.length];
        const overlaps = [...actors, target].some(p => p && p.y < y && y - p.y < obstacle.height &&
          Math.abs(p.x - x) < obstacle.width / 2 + 9);
        if (overlaps) ctx.globalAlpha = .23;
        const sprite = tile.object === 'tree' ? treePose(obstacle, bend('treeBendPx'))
          : tile.object === 'sparse' ? treePose(obstacle, bend('sparseTreeBendPx')) : obstacle;
        const left = x - sprite.width / 2, top = y - sprite.height + 7;
        ctx.drawImage(sprite, left, top);
        if (tile.object === 'mound') this.termites.draw(ctx,tile.id,left,top,dt);
        ctx.globalAlpha = 1;
      }
    }
    if (battle.path && !battle.active.enemy) this.drawMovementStops(battle);
    // Use the terrain transform and bounds even when the camera moves or zooms.
    if (!battle.mission.indoor) {
      this.particles.draw(ctx, width, height, dt);
      this.butterflies.draw(ctx, width, height, dt, this);
    }
    if (this.cursor != null && !arrival) {
      const p = this.positions[this.cursor];
      brackets(ctx,p.x,p.y+16,'#ffef84');
    }
    for (const id of battle.forecast?.attack?.displacement ?? []) {
      const p = this.positions[id];
      ring(ctx,p.x,p.y,'#ffbd40');
    }
    if (arrival) {
      const speaker = arrival.line && actors[arrival.line[0]];
      if (speaker) pointer(ctx,speaker.x,speaker.y-49,'#ffd16b');
      ctx.restore();
      return;
    }
    for (const actor of actors) {
      const {unit,x,y} = actor;
      if (unit.enemy || !unit.hp) continue;
      const drops = sweatDrops(unit.endStamina);
      if (!drops) continue;
      // Move beside the head if another unit stands directly behind this one.
      const offset = 16 + drops*5;
      const spots = [[x,y-54],[x+offset,y-41],[x-offset,y-41]];
      const [left,top] = spots.find(([cx,cy]) => !actors.some(other =>
        other !== actor && Math.abs(other.x-cx)<offset && other.y>cy && other.y-40<cy+12
      )) ?? spots[0];
      drawSweat(ctx,left,top,drops);
    }
    for (const actor of actors) {
      const {unit,x,y,lift=0} = actor;
      if (!unit.enemy || !unit.hp || !unit.label ||
          x+this.offsetX < -24 || x+this.offsetX > canvas.width+24 ||
          y+this.offsetY < -24 || y+this.offsetY > canvas.height+70) continue;
      const top = y-lift-58;
      ctx.save();
      ctx.globalAlpha = battle.emerging.includes(unit) ? this.emergence : 1;
      const width = Math.max(12,unit.label.length*7+4);
      box(ctx,x-width/2,top-9,width,11,'#211936');
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff0b6';
      ctx.fillText(unit.label,x,top);
      ctx.restore();
    }
    if (effect) {
      drawStrike(ctx, actors.find(a => a.unit === battle.active), impact, effect, pose.reach);
    } else if (victim) {
      brackets(ctx, impact.x, impact.y, battle.active.enemy ? '#ff7865' : '#ffdc61');
      if (battle.active.enemy) threat(ctx, player, impact);
    } else {
      for (const actor of actors) {
        if (actor.unit.enemy && actor.unit !== battle.active && !battle.emerging.includes(actor.unit)) pointer(ctx, actor.x, actor.y - 48, '#ff5d65');
      }
    }
    if (!effect && (!walk || battle.active.enemy) && !(battle.active.enemy && victim)) {
      pointer(ctx, player.x, player.y - 49 + Math.round(Math.sin(this.tick * 4) * 2), '#c1f765');
    }
    ctx.restore();
  }
}
