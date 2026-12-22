import { ambush, intro, party, idAt } from '../core/meadow-ridge.js';

// The opening only changes poses. Skipping it leaves exactly the same first turn.
export class Arrival {
  constructor() {
    this.beats = ['enter', 0, 1, 'advance', 'rush', 2, 3];
    this.elapsed = 0;
  }
  get beat() { return this.beats[0]; }
  get line() { return intro.lines[this.beat]; }
  next() { this.beats.shift(); this.elapsed = 0; }
  tick(dt, onStep) {
    this.elapsed += dt;
    const duration = this.line ? intro.speech : intro[this.beat];
    if (onStep && !this.line) {
      const crossing = (index, from, to, point) => {
        const rate = (to - from) / duration;
        const old = Math.floor(Math.max(0, this.elapsed - dt) * Math.abs(rate) + 1e-8);
        const now = Math.floor(Math.min(duration, this.elapsed) * Math.abs(rate) + 1e-8);
        for (let n = old + 1; n <= now; n++) onStep(index, idAt(point(from + Math.sign(rate) * n)));
      };
      if (this.beat === 'rush') {
        ambush.forEach(({fromY, at}, i) => crossing(party.length + i, fromY, at[1], y => [at[0], y]));
      } else {
        const entering = this.beat === 'enter';
        party.forEach(({at}, i) => crossing(i, entering ? 0 : intro.firstStop,
          entering ? intro.firstStop : at[0], x => [x, at[1]]));
      }
    }
    if (this.elapsed >= duration) this.next();
    return this.beats.length > 0;
  }
  pose(index, positions) {
    const point = (x,y) => positions[idAt([x,y])];
    const motion = (start,end,axis,fixed) => {
      const distance = Math.abs(end-start);
      const progress = Math.min(1,this.elapsed/intro[this.beat])*distance;
      const n = Math.floor(progress), t = progress-n;
      const sign = Math.sign(end-start);
      const at = step => axis === 'x' ? point(start+sign*step,fixed) : point(fixed,start+sign*step);
      const a = at(n), b = at(Math.min(n+1,distance));
      return {
        x: Math.round(a.x+(b.x-a.x)*t), y: Math.round(a.y+(b.y-a.y)*t),
        step: Math.round(3*Math.sin(progress*Math.PI)), lift: Math.round(3*Math.sin(t*Math.PI)),
        direction: axis === 'x' ? 1 : -sign, away: b.y<a.y,
      };
    };
    if (index < party.length) {
      const [x,y] = party[index].at;
      if (this.beat === 'enter') return motion(0,intro.firstStop,'x',y);
      if (this.beat === 0 || this.beat === 1) return point(intro.firstStop,y);
      if (this.beat === 'advance') return motion(intro.firstStop,x,'x',y);
      return point(x,y);
    }
    const flanker = ambush[index-party.length];
    if (!flanker) return;
    if (this.beats.includes('rush') && this.beat !== 'rush') return null;
    if (this.beat === 'rush') return motion(flanker.fromY,flanker.at[1],'y',flanker.at[0]);
  }
}
