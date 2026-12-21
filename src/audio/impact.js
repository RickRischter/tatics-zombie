// A single short pitch sweep shared by all melee hits.
let context;

export function unlockAudio() {
  try {
    if (!globalThis.AudioContext) return;
    context ??= new AudioContext();
    if (context.state === 'suspended' || context.state === 'interrupted') {
      context.resume().catch(() => {});
    }
  } catch {
    // Audio is optional on devices without a usable output.
  }
}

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
