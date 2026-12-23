// Audio-rate counterpart of docs/meadow_ridge/sounds/wind.scd.
const fadeSeconds = 10;
const random = () => 2 * Math.random() - 1;
const clip = (x, low, high) => Math.max(low, Math.min(high, x));
// SuperCollider Lag reaches 0.1% of the initial error in the given time.
const lag = (x, target, dt, seconds) => target + (x - target) * Math.pow(.001, dt / seconds);

function slowNoise() {
  // Quadratic interpolation between random midpoints, as in LFNoise2.
  let a = random(), b = random(), c = random(), t = 0;
  return step => {
    t += step;
    if (t >= 1) {
      t -= 1;
      a = b;
      b = c;
      c = random();
    }
    return b + .5 * ((a - b) * (1 - t) ** 2 + (c - b) * t * t);
  };
}

function pinkNoise() {
  // Voss-McCartney noise. Refresh one octave per sample plus a white component.
  const rows = Float32Array.from({ length: 10 }, random);
  let sum = rows.reduce((a, b) => a + b), counter = 0;
  return () => {
    counter = (counter + 1) & 1023;
    if (counter) {
      const row = 31 - Math.clz32(counter & -counter);
      const previous = rows[row];
      rows[row] = random();
      sum += rows[row] - previous;
    }
    return (sum + random()) * .08;
  };
}

class Filter {
  z1 = 0;
  z2 = 0;

  // Second-order Butterworth high-pass or low-pass.
  pass(hz, high) {
    const k = Math.tan(Math.PI * hz / sampleRate);
    const norm = 1 / (1 + Math.SQRT2 * k + k * k);
    this.b0 = this.b2 = (high ? 1 : k * k) * norm;
    this.b1 = (high ? -2 : 2) * this.b0;
    this.a1 = 2 * (k * k - 1) * norm;
    this.a2 = (1 - Math.SQRT2 * k + k * k) * norm;
  }

  band(hz, rq) {
    const angle = 2 * Math.PI * Math.min(hz, sampleRate * .45) / sampleRate;
    const k = Math.tan(angle * rq / 2);
    this.b0 = k / (1 + k);
    this.b1 = 0;
    this.b2 = -this.b0;
    this.a1 = -2 * Math.cos(angle) / (1 + k);
    this.a2 = (1 - k) / (1 + k);
  }

  tick(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

function channel() {
  const pink = pinkNoise();
  const high = new Filter(), low = new Filter(), air = new Filter();
  high.pass(85, true);
  return (output, energy, cutoff, from, to) => {
    low.pass(300 + energy * 450, false);
    air.band(cutoff, .85);
    for (let i = 0; i < output.length; i++) {
      const base = low.tick(high.tick(pink()));
      const gain = from + (to - from) * (i + 1) / output.length;
      output[i] = clip((base + air.tick(random()) * energy) * gain, -.7, .7);
    }
  };
}

class RidgeWind extends AudioWorkletProcessor {
  channels = [channel(), channel()];
  gust = slowNoise();
  ripple = slowNoise();
  volume = 0;
  gain = 0;
  envelope = 0;
  envelopeStart = 0;
  envelopeTarget = 0;
  envelopeElapsed = 0;
  power = 0;
  frames = 0;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (!data) {
        this.fadeTo(0);
        return;
      }
      this.target = {
        volume: clip(data.volume, 0, 1),
        strength: clip(data.strength, 0, 1),
        rate: clip(data.rate, .02, 1),
        brightness: clip(data.brightness, 300, 5000),
      };
      this.fadeTo(1);
      this.strength ??= this.target.strength;
      this.rate ??= this.target.rate;
      this.brightness ??= this.target.brightness;
    };
  }

  fadeTo(target) {
    if (target === this.envelopeTarget) return; // Live tuning must not restart the fade.
    this.envelopeStart = this.envelope;
    this.envelopeTarget = target;
    this.envelopeElapsed = 0;
  }

  process(inputs, [output]) {
    const target = this.target;
    if (!target || (!this.envelopeTarget && !this.envelope && !this.gain)) return true;
    const dt = output[0].length / sampleRate;
    this.envelopeElapsed = Math.min(fadeSeconds, this.envelopeElapsed + dt);
    if (this.envelopeElapsed > fadeSeconds - 1e-9) this.envelopeElapsed = fadeSeconds;
    const fraction = this.envelopeElapsed / fadeSeconds;
    this.envelope = this.envelopeStart + (this.envelopeTarget - this.envelopeStart) * fraction;
    this.volume = lag(this.volume, target.volume, dt, .5);
    if (!target.volume && this.volume < .000001) this.volume = 0;
    if (!this.volume && !this.gain) return true; // The previous block already reported silence.
    this.strength = lag(this.strength, target.strength, dt, 2);
    this.rate = lag(this.rate, target.rate, dt, 1);
    this.brightness = lag(this.brightness, target.brightness, dt, 1);
    const gust = .5 + .5 * this.gust(dt * this.rate);
    const energy = clip(this.strength * (.35 + gust) + this.ripple(dt * .8) * .04, 0, 1);
    const cutoff = this.brightness * (.45 + energy);
    const gain = (.2 + energy) * this.volume * this.envelope;
    for (let ch = 0; ch < output.length; ch++) {
      this.channels[ch](output[ch], energy, cutoff, this.gain, gain);
    }
    // Meter the final stereo samples after filtering, gain and peak limiting.
    for (const samples of output) {
      for (let i = 0; i < samples.length; i++) this.power += samples[i] * samples[i];
    }
    this.frames += output[0].length;
    const silent = (!this.envelope && !this.envelopeTarget) || (!target.volume && !this.volume);
    if (this.frames >= sampleRate * .05 || silent) {
      const dbFS = silent ? -Infinity : 10 * Math.log10(this.power / (this.frames * output.length));
      this.port.postMessage({ dbFS, seconds: this.frames / sampleRate });
      this.frames = this.power = 0;
    }
    this.gain = gain;
    return true;
  }
}

registerProcessor('ridge-wind', RidgeWind);
