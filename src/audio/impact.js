import { footstep } from "./footsteps/steps.js";
import { attachWind } from './environment/wind/wind.js';

let context;
export function audioContext() { return context; }

export function unlockAudio() {
  try {
    if (!globalThis.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      attachWind(context);
    }
    if (context.state === 'suspended' || context.state === 'interrupted') {
      context.resume().catch(() => {});
    }
  } catch {
    // Audio is optional on devices without a usable output.
  }
}

// Add a double crunch, a palm slap, a wood crack or a short metallic scrape.
export function impactTexture(samples, rate, kind) {
  let low = 0, previous = 0;
  for (let i=0; i<samples.length; i++) {
    const u = i/samples.length, t = i/rate;
    const noise = 2*Math.random()-1;
    low += .16*(noise-low);
    let value;
    if (kind === 'bite') {
      const crunch = Math.exp(-18*u) + .8*Math.exp(-22*Math.abs(u-.32));
      value = (low*2 + noise*.52)*crunch;
    } else if (kind === 'swat') {
      value = noise*Math.exp(-11*u) + low*1.7*Math.exp(-6*u);
    } else if (kind === 'axe') {
      value = (noise + 1.6*low)*Math.exp(-21*u) + .4*Math.sin(2*Math.PI*415*t)*Math.exp(-6*u);
    } else {
      value = (noise-previous)*Math.sin(Math.PI*u)*Math.exp(-3*u);
    }
    samples[i] = value * Math.min(1,(1-u)*40);
    previous = noise;
  }
}

export function playImpact(attack) {
  if (context?.state !== 'running' || document.hidden) return;
  const { kind, volume, pitchHz, noise, decaySeconds: duration } = attack;
  const start = context.currentTime;
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = kind === 'swat' || kind === 'axe' ? 'sine' : 'triangle';
  tone.frequency.setValueAtTime(pitchHz, start);
  tone.frequency.exponentialRampToValueAtTime(pitchHz*(kind === 'knife' ? .78 : .31), start + duration*.45);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume*(1-noise*.65), start + .004);
  gain.gain.linearRampToValueAtTime(volume*.12, start + duration*.42);
  gain.gain.linearRampToValueAtTime(0, start + duration);
  tone.connect(gain);
  gain.connect(context.destination);
  tone.onended = () => { tone.disconnect(); gain.disconnect(); };
  tone.start(start);
  tone.stop(start + duration);
  if (!noise || !context.createBuffer) return;
  const texture = context.createBufferSource();
  const level = context.createGain();
  const rate = context.sampleRate;
  texture.buffer = context.createBuffer(1,Math.ceil(duration*rate),rate);
  impactTexture(texture.buffer.getChannelData(0),rate,kind);
  level.gain.value = volume*noise;
  texture.connect(level);
  level.connect(context.destination);
  texture.onended = () => { texture.disconnect(); level.disconnect(); };
  texture.start(start);
}

export function playStep(tile, enemy, delay, options) {
  footstep(context, tile, enemy, delay, options);
}
