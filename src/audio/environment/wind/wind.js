import { measureWind, configureMotion } from '../../../core/wind.js';

const motionURL = new URL('./motion.json', import.meta.url);
// A single wind voice shares the impact audio context across missions.
const settingsURL = new URL('./wind.json', import.meta.url);
const processorURL = new URL('./wind-processor.js', import.meta.url);
let context, voice, active = false, loading = false, timer, motionTimer, generation = 0;

export function attachWind(audioContext) {
  context = audioContext;
  if (active) startWind();
}

export function setWindActive(enabled) {
  if (enabled === active) return;
  active = enabled;
  generation++;
  if (active) {
    readMotion(generation);
    startWind();
  }
  else {
    clearTimeout(timer);
    clearTimeout(motionTimer);
    if (voice) voice.port.postMessage(null);
    else measureWind(-Infinity, 0);
  }
}

async function startWind() {
  if (!context?.audioWorklet || loading) return;
  loading = true;
  try {
    if (!voice) {
      await context.audioWorklet.addModule(processorURL.href);
      voice = new AudioWorkletNode(context, 'ridge-wind', { outputChannelCount: [2] });
      voice.port.onmessage = ({ data }) => {
        measureWind(data.dbFS, data.seconds);
      };
      voice.connect(context.destination);
    }
    if (active) {
      let version;
      do {
        version = generation;
        await readSettings(version);
      } while (active && version !== generation);
    }
  } catch (error) {
    console.warn('Wind audio unavailable', error);
  } finally {
    loading = false;
  }
}

function liveEditing() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

// The visual layer must also run before audio unlock and without AudioWorklet.
async function readMotion(version) {
  await read(motionURL, data => {
    if (version === generation) configureMotion(data);
  });
  if (liveEditing() && active && version === generation)
    motionTimer = setTimeout(() => readMotion(version), 1000);
}

async function read(url, apply) {
  try {
    const response = await fetch(url, { cache: liveEditing() ? 'no-store' : 'default' });
    if (!response.ok) throw new Error(response.statusText);
    const settings = await response.json();
    if (active) apply(settings);
  } catch (error) {
    // Keep each last good preset independently during partial writes.
    console.warn('Could not apply ' + url.pathname, error);
  }
}

async function readSettings(version) {
  await read(settingsURL, settings => {
    if (version !== generation) return;
    const keys = ['volume', 'strength', 'rate', 'brightness'];
    if (!keys.every(key => Number.isFinite(settings?.[key]))) throw new Error('Invalid wind controls');
    voice.port.postMessage(settings);
  });
  if (liveEditing() && active && version === generation) timer = setTimeout(startWind, 1000);
}
