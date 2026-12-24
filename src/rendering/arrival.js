import { intro, party, idAt } from '../core/meadow-ridge.js';

// The opening only changes poses. Skipping leaves the same first turn.
export class Arrival {
  constructor() {
    this.beats = [{ duration: intro.enter }, ...intro.lines.map(line => ({ line, duration: intro.speech }))];
    let from = party[1].at;
    for (const [to, travel, hold] of intro.tour) {
      this.beats.push({ from, to, travel, duration: travel + hold });
      from = to;
    }
    this.index = this.elapsed = 0;
  }
  get beat() { return this.beats[this.index]; }
  get line() { return this.beat?.line; }
  next() { this.index++; this.elapsed = 0; }
  tick(dt, onStep) {
    if (!this.beat) return false;
    const before = this.elapsed;
    this.elapsed = Math.min(this.beat.duration, before + dt);
    if (this.index === 0 && onStep) {
      party.forEach(({at:[x,y]},i) => {
        const end = Math.floor(this.elapsed / intro.enter * x);
        for (let n = Math.floor(before / intro.enter * x) + 1; n <= end; n++) onStep(i,idAt([n,y]));
      });
    }
    if (this.elapsed >= this.beat.duration) this.next();
    return !!this.beat;
  }
  focus(positions) {
    const {from, to, travel} = this.beat;
    if (!to) return positions[idAt(party[1].at)];
    const a = positions[idAt(from)], b = positions[idAt(to)];
    const u = Math.min(1, this.elapsed / travel);
    const t = u*u*(3-2*u);
    return {x: a.x+(b.x-a.x)*t, y: a.y+(b.y-a.y)*t};
  }
  pose(index, positions) {
    if (this.index !== 0 || !party[index]) return;
    const [x,y] = party[index].at;
    const progress = this.elapsed / intro.enter * x;
    const n = Math.floor(progress), t = progress-n;
    const a = positions[idAt([n,y])], b = positions[idAt([n+1,y])];
    return {
      x: Math.round(a.x+(b.x-a.x)*t), y: Math.round(a.y+(b.y-a.y)*t),
      step: Math.round(3*Math.sin(progress*Math.PI)), lift: Math.round(3*Math.sin(t*Math.PI)),
      direction: 1,
    };
  }
}
