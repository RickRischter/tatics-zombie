const url = new URL('./steps.json', import.meta.url);
let settings, timer, active = false, generation = 0;
const previous = [-1, -1];
let hordeVoices = 0;

export function setStepsActive(enabled) {
  if (active === enabled) return;
  active = enabled;
  clearTimeout(timer);
  generation++;
  if (enabled) refresh(generation);
}

async function refresh(version) {
  const live = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  try {
    const response = await fetch(url, { cache: live ? 'no-store' : 'default' });
    const data = await response.json();
    function valid(group, keys) {
      return keys.every(k => Number.isFinite(group?.[k]) && group[k] >= 0);
    }
    if (!['human','zombie'].every(k => valid(data[k], ['volume','pitchHz','drag'])) ||
        !['grass','tallGrass','dirt'].every(k => valid(data[k], ['thump','texture','brightnessHz','duration']))) {
      throw new Error('Invalid footstep controls');
    }
    if (generation === version) settings = data;
  } catch (error) {
    console.warn('Could not load footsteps', error);
  }
  if (live && active && generation === version) timer = setTimeout(refresh, 1000, version);
}

// Each take changes weight, pitch and contact time. Fresh noise supplies the grit.
const takes = [[1, 1, 1], [.85, 1.13, .88], [1.08, .91, 1.12]];
export function synthesize(samples, rate, actor, ground, take, tall) {
  const [weight, pitch, stretch] = takes[take];
  const contact = Math.max(.025, ground.duration * stretch);
  const cutoff = 1 - Math.exp(-2 * Math.PI * ground.brightnessHz * pitch / rate);
  let low = 0, bass = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, u = t / contact;
    phase += 2 * Math.PI * actor.pitchHz * pitch * (.72 + .75 * Math.exp(-65*t)) / rate;
    const heel = ground.thump * Math.sin(phase) * Math.exp(-32*t);
    low += cutoff * (Math.random() * 2 - 1 - low);
    bass += .08 * (low - bass);
    const rustle = tall ? .68 * Math.exp(-45 * (u - .57) ** 2) : 0;
    const scrape = actor.drag * Math.exp(-130 * (t - .14) ** 2) * (.7 + .3 * Math.sin(97*t));
    const grit = (low - bass) * ground.texture * (Math.exp(-3.6*u) + rustle + scrape);
    const envelope = Math.min(1, t * 350, (samples.length - i) / (.02 * rate));
    samples[i] = Math.max(-.7, Math.min(.7, actor.volume * weight * envelope * (heel + grit)));
  }
}

export function footstep(context, tile, enemy, delay = 0, options = {}) {
  if (!active || !settings || !context?.createBuffer || context.state !== 'running' || document.hidden) return;
  if (options.horde && hordeVoices >= 12) return;
  const actor = enemy ? settings.zombie : settings.human;
  const ground = tile.dirt ? settings.dirt : tile.tall ? settings.tallGrass : settings.grass;
  const index = Number(enemy);
  const take = (previous[index] + 1 + Math.floor(Math.random() * 2)) % takes.length;
  previous[index] = take;
  const rate = context.sampleRate;
  const stretch = options.stretch ?? 1;
  const duration = Math.min(1, Math.max(.35, ground.duration * 1.4))*stretch;
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  synthesize(buffer.getChannelData(0), rate, {...actor,volume:actor.volume*(options.gain ?? 1)}, {...ground,duration:ground.duration*stretch}, take, tile.tall);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const pan = options.pan != null && context.createStereoPanner ? context.createStereoPanner() : null;
  if (pan) { pan.pan.value = options.pan; source.connect(pan).connect(context.destination); }
  else source.connect(context.destination);
  if (options.horde) hordeVoices++;
  source.onended = () => {
    source.disconnect();
    pan?.disconnect();
    if (options.horde) hordeVoices--;
  };
  source.start(context.currentTime + delay);
}
