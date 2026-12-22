import { box, oval, randomSequence, surface } from '../pixels.js';

const url = new URL('./tall-grass.json', import.meta.url);
const layouts = new Map(), atlases = new Map();
let style, timer, generation = 0;
export let grassRevision = 0;

export function configureGrass(data) {
  const { dryness, drynessVariation, patchSizeTiles, minHeightPx, maxHeightPx, tuftsPerTile, seedHeadChance } = data;
  if (![dryness, drynessVariation, seedHeadChance].every(x => Number.isFinite(x) && x >= 0 && x <= 1) ||
      !Number.isFinite(patchSizeTiles) || patchSizeTiles <= 0 ||
      ![minHeightPx, maxHeightPx, tuftsPerTile].every(Number.isInteger) ||
      minHeightPx < 3 || maxHeightPx < minHeightPx || maxHeightPx > 40 || tuftsPerTile < 0 || tuftsPerTile > 40)
    throw new Error('Invalid tall grass settings');
  if (style && Object.keys(style).every(key => style[key] === data[key])) return;
  style = { dryness, drynessVariation, patchSizeTiles, minHeightPx, maxHeightPx, tuftsPerTile, seedHeadChance };
  layouts.clear();
  atlases.clear();
  grassRevision++;
}

let enabled = false;
export function setGrassActive(active) {
  if (enabled === active) return;
  enabled = active;
  clearTimeout(timer);
  const version = ++generation;
  if (!active) return;
  const live = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  async function reload() {
    try {
      const response = await fetch(url, { cache: live ? 'no-store' : 'default' });
      if (!response.ok) throw new Error(response.statusText);
      const data = await response.json();
      if (version === generation) configureGrass(data);
    } catch (error) {
      console.warn('Could not update tall grass', error);
    }
    if (live && version === generation) timer = setTimeout(reload, 1000);
  }
  reload();
}

const clamp = x => Math.max(0, Math.min(1,x));
export function drynessAt(x,y) {
  // Continuous hills of green and straw in map coordinates, independent of camera and height.
  const u = x * Math.PI / style.patchSizeTiles, v = y * Math.PI / style.patchSizeTiles;
  const variation = .62*Math.sin(u + .68*Math.sin(v)) + .38*Math.cos(1.42*v - .63*u);
  const contrast = 4 * style.dryness * (1 - style.dryness);
  return clamp(style.dryness + contrast * style.drynessVariation * variation);
}

function layout(tile) {
  const random = randomSequence(9613 * tile.id + 73);
  const tufts = [];
  for (let i=0; i<style.tuftsPerTile; i++) {
    const dx = random()*.86-.43, dy = random()*.86-.43;
    const x = tile.x + dx, y = tile.y + dy;
    const tone = Math.round(drynessAt(x,y)*15);
    const height = Math.round(3*clamp(.64*random() + .18*(1+Math.sin(x*.92-y*1.25))));
    const shape = Math.floor(random()*3);
    const head = random() < style.seedHeadChance;
    tufts.push({ dx: Math.round(28*(dx-dy)), dy: dx+dy, tone, height, shape, head });
  }
  return tufts.sort((a,b) => a.dy-b.dy);
}

const green = [0x325c31,0x417b35,0x69a839,0x92c448,0xc6df63,0xe6ed92];
const straw = [0x80552b,0xad732e,0xcd933b,0xe5b749,0xf6d774,0xffebac];
function shade(index, tone) {
  const channel = shift => {
    const a = (green[index] >> shift) & 255, b = (straw[index] >> shift) & 255;
    return Math.round(a + (b-a)*tone/15);
  };
  return 'rgb(' + [16,8,0].map(channel).join(',') + ')';
}

const palettes = Array.from({ length: 16 }, (_, tone) => green.map((_, index) => shade(index, tone)));

// One sprite sheet per integer wind pose. Reuse the same clumps across the hillside.
function atlas(bend) {
  const w = 36+bend, h = style.maxHeightPx+8;
  const canvas = surface(w*24,h*16);
  const ctx = canvas.getContext('2d');
  const ready = new Set();
  return (out, x, y, tuft) => {
    const {tone, height, shape, head} = tuft;
    const col = height*6 + shape*2 + Number(head);
    const sx = w*col, sy = h*tone;
    const key = col+24*tone;
    if (!ready.has(key)) {
      ready.add(key);
      const palette = palettes[tone];
      const random = randomSequence(57+shape*913);
      const size = Math.round(style.minHeightPx + (style.maxHeightPx-style.minHeightPx)*height/3);
      const base = sy+h-3, root = sx+18;
      oval(ctx,root,base,4,1,'#51442155');
      for (let j=-2; j<=2; j++) {
        const length = j===0 ? size : Math.round(size*(.42+.52*random()));
        const lean = (j*.15 + (shape-1)*.08)*length;
        const color = palette[j+2];
        let last = root;
        for (let k=0; k<=length; k++) {
          const tip = root + Math.round((lean+bend*(length/style.maxHeightPx))*(k/length)**2);
          const width = Math.max(1,Math.abs(tip-last));
          box(ctx,tip>last ? tip-width+1 : tip,base-k,width,1,k<3 ? palette[0] : color);
          last = tip;
        }
        if (head && j===0) {
          box(ctx,last,base-length-3,1,4,palette[5]);
          box(ctx,last+1,base-length-2,1,2,palette[4]);
        }
      }
    }
    out.drawImage(canvas,sx,sy,w,h,x-18,y-h+3,w,h);
  };
}

export function drawTallGrass(ctx,tile,x,y,h,bend) {
  if (!style) return;
  if (!layouts.has(tile.id)) layouts.set(tile.id, layout(tile));
  if (!atlases.has(bend)) {
    if (atlases.size >= 5) atlases.delete(atlases.keys().next().value);
    atlases.set(bend, atlas(bend));
  }
  const draw = atlases.get(bend);
  for (const tuft of layouts.get(tile.id)) draw(ctx,x+tuft.dx,y+Math.round(h*tuft.dy),tuft);
}
