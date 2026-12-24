import { audioContext } from '../impact.js';

const url = new URL('./moans.json', import.meta.url);
const range = ([a,b]) => a + Math.random() * (b-a);
const profiles = new Map();
const playing = new Map();
let settings, wait, reload = 0, reading = false;

async function tune() {
  const live = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  if (reading || (!live && settings)) return;
  reading = true;
  try {
    const response = await fetch(url, { cache: live ? 'no-store' : 'default' });
    const m = await response.json();
    const valid = ['delaySeconds','pitchHz','roughness','timeScale','resonance'].every(k =>
      Array.isArray(m[k]) && m[k].length === 2 && m[k].every(Number.isFinite) &&
      m[k][0] >= 0 && m[k][1] >= m[k][0]);
    if (!valid || !Number.isFinite(m.volume) || !Number.isFinite(m.radiusPx) || m.radiusPx <= 0)
      throw new Error('Invalid moan settings');
    settings = m;
    for (const profile of profiles.values()) assign(profile);
  } catch (error) {
    console.warn('Could not load moans', error);
  } finally { reading = false; }
}

function assign(profile) {
  if (!settings || profile.pitchHz !== undefined) return;
  for (const key of ['pitchHz','roughness','timeScale','resonance']) profile[key] = range(settings[key]);
}

export function stopVoices() {
  for (const { source } of playing.values()) source.stop();
  playing.clear();
}

export function resetVoices(units) {
  stopVoices();
  profiles.clear();
  addVoices(units);
  wait = 1.5;
  reload = 0;
}

export function addVoices(units) {
  for (const unit of units) {
    if (!unit.enemy || profiles.has(unit)) continue;
    const profile = { take: Math.floor(Math.random()*4) };
    assign(profile);
    profiles.set(unit, profile);
  }
}

// Falling groan, rising whine, double grunt and a long, breaking rasp.
// Each contour has its own vowel resonances and amplitude envelope.
const calls = [
  [1.35, 510, 950, t => 1.18-.46*t, t => 1-t*.5],
  [1.08, 390, 1530, t => .82+.5*Math.sin(t*2.7), t => .6+.4*t],
  [.93, 680, 1170, t => 1.1-.23*((2*t)%1), t => Math.sin(2*Math.PI*t)**2],
  [1.72, 450, 820, t => .9+.1*Math.sin(10*t)-.18*t, t => .66+.29*Math.sin(27*t)],
];

export function moanBuffer(ctx, voice) {
  const [length, first, second, pitch, amplitude] = calls[voice.take];
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate*Math.max(.1, Math.min(4, length*voice.timeScale))), rate);
  const samples = buffer.getChannelData(0);
  let phase = 0, jitter = 0;
  const peaks = [first, second].map(hz => {
    const r = Math.exp(-Math.PI*120/rate);
    const a = 2*r*Math.cos(2*Math.PI*hz*voice.resonance/rate);
    let y = 0, last = 0;
    return x => {
      const next = (1-r)*x + a*y - r*r*last;
      last = y;
      y = next;
      return y;
    };
  });
  let max = .001;
  for (let i=0; i<samples.length; i++) {
    const t = i/samples.length, noise = Math.random()*2-1;
    jitter += .015*(noise-jitter);
    phase += voice.pitchHz * pitch(t) * (1+voice.roughness*jitter) / rate;
    const pulse = (phase%1)*2-1;
    const breath = pulse*(1+voice.roughness*Math.sin(Math.PI*phase)) + noise*voice.roughness*.6;
    const vowel = peaks[0](breath) + .7*peaks[1](breath) + .3*Math.sin(phase*2*Math.PI);
    samples[i] = Math.tanh(vowel)*amplitude(t)*Math.sin(Math.PI*t);
    max = Math.max(max, Math.abs(samples[i]));
  }
  for (let i=0; i<samples.length; i++) samples[i] *= .55/max;
  return buffer;
}

export function updateVoices(battle, field, walk, dt) {
  const ctx = audioContext();
  if (!ctx?.createStereoPanner || ctx.state !== 'running') return;
  reload -= dt;
  if (reload <= 0) { reload = 1; tune(); }
  if (!settings) return;
  wait -= dt;
  const audible = [];
  for (const [unit, profile] of profiles) {
    const motion = battle.active === unit ? walk : field.ambush?.moves.find(move => move.unit === unit);
    const pos = motion ? field.walkPose(unit, motion) : field.positions[unit.position];
    const x = pos.x + field.offsetX - field.canvas.width/2;
    const y = pos.y + field.offsetY - field.canvas.height/2;
    const level = unit.hp ? Math.max(0,1-Math.hypot(x,y)/settings.radiusPx) : 0;
    let sound = playing.get(unit);
    if (!sound && level > .05 && wait <= 0) audible.push({unit,profile});
    if (sound) {
      sound.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1,x/(field.canvas.width/2))), ctx.currentTime,.055);
      sound.gain.gain.setTargetAtTime(level*Math.max(0,Math.min(1,settings.volume)),ctx.currentTime,.065);
    }
  }
  if (!audible.length || playing.size >= 2) return;
  const { unit, profile } = audible[Math.floor(Math.random()*audible.length)];
  const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
  source.buffer = moanBuffer(ctx, profile);
  gain.gain.value = 0;
  source.connect(gain).connect(pan).connect(ctx.destination);
  playing.set(unit, { source, gain, pan });
  source.onended = () => {
    if (playing.get(unit)?.source === source) playing.delete(unit);
    source.disconnect(); gain.disconnect(); pan.disconnect();
  };
  source.start();
  wait = Math.max(.5, range(settings.delaySeconds));
}
