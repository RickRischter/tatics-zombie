import { audioContext, unlockAudio } from '../impact.js';
import defaults from './ui.json' with { type: 'json' };

const buffers = new Map();
let levels = defaults, nextCheck = 0;
async function tune() {
  if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname) || performance.now() < nextCheck) return;
  nextCheck = performance.now() + 1000;
  try {
    const response = await fetch(new URL('./ui.json', import.meta.url), { cache: 'no-store' });
    const data = await response.json();
    if (Object.keys(defaults).every(k => Number.isFinite(data[k]) && data[k] >= 0 && data[k] <= 1)) {
      levels = data;
    }
  } catch {
    // Keep the last valid mix during edits or while offline.
  }
}

export async function playUI(kind) {
  unlockAudio();
  const ctx = audioContext();
  if (!ctx?.decodeAudioData || document.hidden) return;
  tune();
  try {
    if (!buffers.has(kind)) {
      const url = new URL(kind + '.wav', import.meta.url);
      buffers.set(kind, fetch(url).then(r => r.arrayBuffer()).then(bytes => ctx.decodeAudioData(bytes)));
    }
    const buffer = await buffers.get(kind);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    gain.gain.value = levels[kind];
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    source.start();
  } catch {
    buffers.delete(kind);
  }
}
