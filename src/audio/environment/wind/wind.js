import { measureWind, configureMotion } from '../../../core/wind.js';

const motionURL = new URL('./motion.json', import.meta.url);
// A single wind voice shares the impact audio context across missions.
const settingsURL = new URL('./wind.json', import.meta.url);
const processorURL = new URL('./wind-processor.js', import.meta.url);
let context, voice, active = false, loading = false, timer, motionTimer, generation = 0;

const windTakes = ['roadside', 'pasture', 'woodland'];
const buffers = new Map();
let take = null, sample, meterTimer, revision = 0, volume = .5;

function stopSample() {
  clearInterval(meterTimer);
  if (!sample) return;
  sample.source.stop();
  sample.source.disconnect();
  sample.gain.disconnect();
  sample.analyser.disconnect();
  sample = null;
}

async function playTake(name) {
  const current = ++revision;
  if (!context || !active) return;
  if (!buffers.has(name)) {
    buffers.set(name, fetch(new URL('./'+name+'.wav', import.meta.url))
      .then(response => {
        if (!response.ok) throw Error('Wind recording unavailable');
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes))
      .catch(error => { buffers.delete(name); throw error; }));
  }
  const buffer = await buffers.get(name);
  if (current !== revision || !active) return;
  stopSample();
  voice?.disconnect();
  const source = context.createBufferSource();
  const gain = context.createGain();
  const analyser = context.createAnalyser();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(analyser);
  analyser.connect(context.destination);
  sample = {source,gain,analyser};
  source.start();
  const samples = new Float32Array(analyser.fftSize);
  meterTimer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const power = samples.reduce((sum,value) => sum + value*value,0) / samples.length;
    measureWind(10*Math.log10(power), .05);
  },50);
}

export async function cycleWind() {
  const next = windTakes[windTakes.indexOf(take)+1] ?? null;
  if (next) {
    await playTake(next);
  } else {
    revision++;
    stopSample();
    voice?.connect(context.destination);
  }
  take = next;
  return take ?? 'original';
}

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
    if (take && context) playTake(take).catch(error => console.warn(error));
    startWind();
  }
  else {
    revision++;
    stopSample();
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
        if (!sample) measureWind(data.dbFS, data.seconds);
      };
      if (!sample) voice.connect(context.destination);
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
    volume = settings.volume;
    if (sample) sample.gain.gain.value = volume;
    voice.port.postMessage(settings);
  });
  if (liveEditing() && active && version === generation) timer = setTimeout(startWind, 1000);
}
