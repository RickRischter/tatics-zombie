import { box, oval } from '../art/pixels.js';
import { contact } from './camera.js';
import defaults from './animations.json' with { type: 'json' };

let settings = defaults, timer, generation = 0, active = false;
const url = new URL('./animations.json', import.meta.url);
const between = ([lo, hi]) => lo + Math.random()*(hi-lo);
const valid = (n,min,max) => Number.isFinite(n) && n >= min && n <= max;
const pair = (a,min,max) => Array.isArray(a) && a.length === 2 &&
  valid(a[0],min,max) && valid(a[1],a[0],max);

export function configureAnimations(data) {
  const t = data.termites;
  if (!pair(t.count,0,20) || !t.count.every(Number.isInteger) || !pair(t.restSeconds,0,600) ||
      !pair(t.walkSeconds,.01,60) || !Number.isInteger(t.pixelSize) || !valid(t.pixelSize,1,5) ||
      !Array.isArray(t.stops) || t.stops.length <= t.count[1] || t.stops.length < 2 ||
      !t.stops.every(p => Array.isArray(p) && p.length===2 && p.every(n => valid(n,0,39))) ||
      !valid(data.biteChance,0,1)) throw new Error('Invalid animation settings');
  for (const kind of ['bite','swat','axe','knife']) {
    const a = data[kind];
    if (!valid(a.speed,.2,4) || !valid(a.lunge,0,1) || !valid(a.recoil,0,1) ||
        !valid(kind==='bite'?a.jawPx:a.swingPx,0,60) || !valid(a.volume,0,1) ||
        !valid(a.pitchHz,30,6000) || !valid(a.noise,0,1) || !valid(a.decaySeconds,.03,2))
      throw new Error('Invalid ' + kind + ' settings');
  }
  if (JSON.stringify(t) === JSON.stringify(settings.termites)) data.termites = settings.termites;
  settings = data;
}

export function setAnimationsActive(enabled) {
  if (active === enabled) return;
  active = enabled;
  const version = ++generation;
  clearTimeout(timer);
  if (!active || !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
  async function poll() {
    try {
      const response = await fetch(url, {cache:'no-store'});
      const data = await response.json();
      if (version === generation) configureAnimations(data);
    } catch (error) { console.warn('Keeping previous animation settings', error); }
    if (version === generation) timer = setTimeout(poll,1000);
  }
  poll();
}

export class Termites {
  colonies = new Map();

  draw(ctx,id,x,y,dt) {
    const t = settings.termites;
    if (this.preset !== t) {
      this.preset = t;
      this.colonies.clear();
    }
    const stops = t.stops;
    if (!this.colonies.has(id)) {
      const [min,max] = t.count;
      const count = min + Math.floor(Math.random()*(max-min+1));
      const first = Math.floor(Math.random()*stops.length);
      this.colonies.set(id,Array.from({length:count}, (_,i) => ({
        index:(first+i)%stops.length, wait:between(t.restSeconds), elapsed:0,
        horizontal: Math.random() < .5,
      })));
    }
    const bugs = this.colonies.get(id);
    for (const bug of bugs) {
      const [a,b] = stops[bug.index];
      bug.wait -= dt;
      if (bug.wait <= 0 && bug.next === undefined) {
        const choices = stops.map((_,i)=>i).filter(i => !bugs.some(other=>other.index===i || other.next===i));
        if (choices.length) {
          bug.next = choices[Math.floor(Math.random()*choices.length)];
          bug.duration = between(t.walkSeconds);
        }
      }
      let dx = a, dy = b;
      if (bug.next !== undefined) {
        const [u,v] = stops[bug.next];
        bug.elapsed += dt;
        const progress = Math.min(1,bug.elapsed/bug.duration);
        dx += (u-a)*progress;
        dy += (v-b)*progress;
        if (progress === 1) {
          bug.index = bug.next;
          bug.next = undefined;
          bug.elapsed = 0;
          bug.wait = between(t.restSeconds);
        }
      }
      const n = t.pixelSize;
      box(ctx,x+dx,y+dy,bug.horizontal ? 2*n : n,bug.horizontal ? n : 2*n,'#331d28');
    }
  }
}

export function chooseAttack(unit) {
  const kind = unit.enemy ? (Math.random()<settings.biteChance ? 'bite':'swat')
    : unit.name === 'Lia' ? 'knife':'axe';
  return { kind, ...settings[kind] };
}

const clamp = x => Math.min(1,Math.max(0,x));
export function attackPose(effect) {
  const t = effect.progress, a = effect.attack;
  const reach = t < contact ? (t/contact)**2 : 1-clamp((t-contact-.05)/.42);
  const recoil = Math.sin(Math.PI*clamp((t-contact)/.35));
  return { reach, lunge:reach*a.lunge, recoil:recoil*a.recoil,
    jaw:a.kind==='bite' ? Math.round(a.jawPx*Math.sin(Math.PI*clamp(t/contact))) : 0 };
}

// Rasterize the swing on the same pixel grid as the characters.
function line(ctx,x,y,u,v,size,color) {
  const steps = Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
  const r = Math.floor(size/2);
  for (let i=0;i<=steps;i++) box(ctx,x-r+(u-x)*i/steps,y-r+(v-y)*i/steps,size,size,color);
}

export function drawStrike(ctx, actor, target, effect, reach) {
  const {attack:a,progress:t} = effect;
  const ink = '#211936', axe = a.kind==='axe', swat = a.kind==='swat';
  const dx = target.x-actor.x, dy = target.y-actor.y;
  const sign = Math.sign(dx) || 1;
  ctx.save();
  ctx.translate(actor.x,actor.y);
  ctx.scale(sign,1);
  const endX = Math.abs(dx)-3, endY = dy-19;
  if (a.kind!=='bite' && t<.78) {
    const swing = t<contact ? 1-reach : -Math.sin(Math.PI*clamp((t-contact)/.38));
    // Finn or Raul chops down, Lia draws back and thrusts, the open hand sweeps across.
    const knife = a.kind === 'knife';
    const arc = swing * a.swingPx * (swing < 0 ? .35 : 1);
    const x = knife ? 14 + (endX-12)*reach - arc*.65 :
      10 + (endX-10)*reach + (swat ? -6*swing : 3);
    const y = -16 + (endY+16)*reach - (knife ? 2*(1-reach) : arc);
    const hx = swat ? x : x-(axe ? 7 : 9);
    const hy = swat ? y : Math.max(-29,Math.min(-7,y+(axe?13:2)*(1-reach)-dy*.26*reach));
    const sleeve = swat?'#427674':axe?'#425484':'#238c83';
    line(ctx,4,-16,hx,hy,6,ink);
    line(ctx,4,-16,hx,hy,4,sleeve);
    if (axe) {
      line(ctx,hx-3,hy+Math.sign(hy-y)*4,x,y,4,ink);
      line(ctx,hx-3,hy+Math.sign(hy-y)*4,x,y,2,'#c57c3e');
      oval(ctx,x,y,5,5,ink);
      box(ctx,x-3,y-3,7,7,'#b34b32');
      line(ctx,x+3,y-4,x+4,y+4,2,'#fff5cf');
    } else if (!swat) {
      line(ctx,hx,hy,x+2,y,4,ink);
      line(ctx,hx,hy,x+2,y,2,'#c1f9ff');
      box(ctx,hx+2,hy-3,2,7,'#ffd87a');
    }
    oval(ctx,hx,hy,swat?5:3,swat?4:3,ink);
    oval(ctx,hx,hy,swat?4:2,swat?3:2,swat?'#a4cc56':'#ffb678');
    if (swat) for (let i=0;i<3;i++) box(ctx,hx+2,hy-3+i*2,4-i,1,'#dcf885');
  }
  const pulse = (t-contact)/.24;
  if (pulse>=0 && pulse<1) {
    const color = a.kind==='bite'?'#ff6754':swat?'#ffda77':axe?'#ffb239':'#91f4ff';
    for (let i=0;i<7;i++) {
      const angle = i*2.4, r = 5+pulse*13;
      const x = endX+r*Math.cos(angle), y=endY+r*Math.sin(angle);
      line(ctx,x,y,x+Math.cos(angle)*4*(1-pulse),y+Math.sin(angle)*4*(1-pulse),2,color);
    }
  }
  ctx.restore();
}
