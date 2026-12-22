import { wind, particleSpeed } from '../core/wind.js';
import { box, surface } from '../art/pixels.js';

const trees = new WeakMap();

export function bend(key) {
  return Math.round(wind.speed * (wind.motion?.[key] ?? 0));
}

// Cache integer pixel poses. The bottom seven rows stay anchored at the roots.
export function treePose(sprite, pixels) {
  if (!pixels) return sprite;
  if (!trees.has(sprite)) trees.set(sprite, new Map());
  const poses = trees.get(sprite);
  if (!poses.has(pixels)) {
    const { width, height } = sprite;
    const canvas = surface(width + pixels * 2, height);
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < height; y++) {
      const heightRatio = Math.max(0, 1 - y / (height - 7));
      const shift = Math.round(pixels * heightRatio ** 2);
      ctx.drawImage(sprite, 0, y, width, 1, pixels + shift, y, width, 1);
    }
    poses.set(pixels, canvas);
  }
  return poses.get(pixels);
}

export class WindParticles {
  distance = 0;
  opacity = 0;
  lastSpeed = 0;

  draw(ctx, width, height, dt) {
    const speed = particleSpeed();
    if (!wind.motion) return;
    const fade = wind.motion.particleFadeSeconds;
    const delta = fade ? dt / fade : 1;
    this.opacity = speed ? Math.min(1, this.opacity + delta) : Math.max(0, this.opacity - delta);
    if (!this.opacity) return;
    if (speed) this.lastSpeed = speed;
    this.distance += dt * this.lastSpeed;
    ctx.save();
    ctx.globalAlpha = this.opacity;
    const span = width + 12;
    for (let i = 0; i < wind.motion.particleCount; i++) {
      const phase = i * 2.4;
      const travel = this.distance * (.86 + .14 * Math.sin(phase));
      const x = (span * (i * .618 + .1) + travel) % span - 6;
      const wave = phase + travel * .042;
      const y = height * (.15 + .7 * ((i * .37 + .25) % 1)) + 7 * Math.sin(wave);
      if (i % 2) {
        box(ctx, x, y, 2, 1, '#fbe0aaa8');
        box(ctx, x - 3, y, 2, 1, '#ffe4b650');
      } else {
        const tilt = Math.round(Math.cos(wave * 2));
        box(ctx, x, y, 4, 1, '#67502e');
        box(ctx, x + 1, y - tilt, 3, 1, i % 4 ? '#e2ad46' : '#a8be42');
        box(ctx, x - 1, y + tilt, 2, 1, '#886431');
      }
    }
    ctx.restore();
  }
}
