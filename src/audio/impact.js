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

// A single short pitch sweep shared by all melee hits.
export function playImpact() {
  if (context?.state !== 'running' || document.hidden) return;
  const start = context.currentTime;
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(380, start);
  tone.frequency.exponentialRampToValueAtTime(95, start + .09);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(.18, start + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, start + .13);
  tone.connect(gain);
  gain.connect(context.destination);
  tone.onended = () => { tone.disconnect(); gain.disconnect(); };
  tone.start(start);
  tone.stop(start + .14);
}

export function playStep(tile, enemy, delay) {
  footstep(context, tile, enemy, delay);
}
