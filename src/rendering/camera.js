// Defaults also cover the first frame and a missing or malformed preset.
export const cameraSettings = {
  followSpeed: 6, turnTransition: .45, attackTransition: .35, attackZoom: 1.30,
  attackHold: .25, deadZoneWidth: .30, deadZoneHeight: .30, verticalOffset: 12,
  enemyFollow: true, attackMidpoint: true,
};

const url = new URL('./camera.json', import.meta.url);
let enabled = false, timer, generation = 0;

function configure(data) {
  const limits = {
    followSpeed: [.1, 100], turnTransition: [0, 5], attackTransition: [0, 3],
    attackZoom: [1, 3], attackHold: [0, 3], deadZoneWidth: [0, 1],
    deadZoneHeight: [0, 1], verticalOffset: [-64, 64],
  };
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (!Number.isFinite(data[key]) || data[key] < min || data[key] > max)
      throw new Error('Invalid camera setting ' + key);
  }
  if (typeof data.enemyFollow !== 'boolean' || typeof data.attackMidpoint !== 'boolean')
    throw new Error('Invalid camera flags');
  for (const key of Object.keys(cameraSettings)) cameraSettings[key] = data[key];
}

export function setCameraActive(active) {
  if (enabled === active) return;
  enabled = active;
  clearTimeout(timer);
  const version = ++generation;
  if (!active) return;
  const live = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  async function reload() {
    try {
      const response = await fetch(url, { cache: live ? 'no-store' : 'default' });
      if (!response.ok) throw new Error(response.statusText);
      const data = await response.json();
      if (version === generation) configure(data);
    } catch (error) {
      console.warn('Keeping previous camera settings', error);
    }
    if (live && version === generation) timer = setTimeout(reload, 1000);
  }
  reload();
}

const mix = (a, b, t) => a + (b-a)*t;
function ease(seconds, duration) {
  const t = duration ? Math.max(0, Math.min(1, seconds/duration)) : Number(seconds >= 0);
  return t*t*(3-2*t);
}

export const contact = .23;

export class TacticalCamera {
  constructor(field, settings = cameraSettings) {
    this.field = field;
    this.settings = settings;
    this.reset();
  }

  reset() {
    this.motion = null;
    this.enemyShot = null;
    this.field.setAttackZoom(1);
  }

  get current() {
    return { x: this.field.panX, y: this.field.panY };
  }

  focus(point) {
    return {
      x: this.field.land.width/2 - point.x,
      y: this.field.land.height/2 - point.y + this.settings.verticalOffset,
    };
  }

  inside(point) {
    const f = this.field, goal = this.focus(point);
    return Math.abs(goal.x - f.panX) <= f.canvas.width * this.settings.deadZoneWidth / 2 &&
      Math.abs(goal.y - f.panY) <= f.playHeight * this.settings.deadZoneHeight / 2;
  }

  glide(to, duration) {
    this.motion = { from: this.current, to, duration, elapsed: 0 };
    if (!duration) this.tick(0);
  }

  // Explicit focus changes, including keyboard navigation and returning to the party.
  show(id, force = false) {
    this.motion = null;
    const point = this.field.positions[id];
    if (force || !this.inside(point)) this.glide(this.focus(point), this.settings.turnTransition);
  }

  turn(battle) {
    this.motion = null;
    if (battle.active.enemy) return;
    const returning = !!this.enemyShot;
    this.enemyShot = null;
    this.show(battle.position, returning);
  }

  walk(steps) {
    this.motion = null;
    // Look ahead along the path so tracking can start before crossing the edge.
    if (steps.some(id => !this.inside(this.field.positions[id]))) {
      this.motion = { follow: steps.at(-1) };
    }
  }

  framing(battle, target) {
    const a = this.field.positions[battle.position], b = this.field.positions[target.position];
    const center = this.settings.attackMidpoint ? { x: (a.x+b.x)/2, y: (a.y+b.y)/2 } : a;
    return this.focus(center);
  }

  aimEnemy(battle, target) {
    // Walking alone never steals the camera. Adjacent attackers of the same
    // survivor keep the previous composition for the entire group.
    if (!target || !this.settings.enemyFollow) return;
    if (this.enemyShot?.target !== target) {
      this.enemyShot = { target, to: this.framing(battle, target) };
    }
    this.glide(this.enemyShot.to, this.settings.attackTransition);
  }

  strike(battle, target, duration) {
    const s = this.settings, enemy = battle.active.enemy;
    const show = !enemy || s.enemyFollow;
    const transition = show ? s.attackTransition : 0;
    const hold = show ? s.attackHold : 0;
    const windup = Math.max(0, transition - duration*contact);
    // Keep the original lunge and impact timing within the animation itself.
    const impact = windup + duration*contact;
    const end = Math.max(windup + duration, impact + hold + transition);
    const timing = { elapsed: 0, windup, duration, end };
    const from = this.current;
    const to = enemy && this.enemyShot?.target === target ? this.enemyShot.to : this.framing(battle,target);
    const zoom = this.field.zoomLevel >= 2 ? s.attackZoom : 1;
    let back = from;
    if (enemy) back = to;
    else if (this.motion?.follow != null) back = this.focus(this.field.positions[battle.position]);
    this.motion = show ? {
      shot: timing, from, to, back, transition, impact, hold, zoom,
    } : null;
    return timing;
  }

  tick(dt, battle, walk) {
    const m = this.motion, f = this.field;
    if (!m) return;
    if (m.follow != null) {
      const pose = walk ? f.playerPose(battle, walk) : f.positions[m.follow];
      const to = this.focus(pose);
      const blend = 1 - Math.exp(-this.settings.followSpeed*dt);
      f.pan(mix(f.panX,to.x,blend), mix(f.panY,to.y,blend));
      if (!walk && Math.hypot(f.panX-to.x,f.panY-to.y) < .25) {
        f.pan(to.x,to.y);
        this.motion = null;
      }
    } else if (m.shot) {
      const time = m.shot.elapsed;
      const enter = ease(time,m.transition);
      const leave = ease(time-m.impact-m.hold,m.transition);
      f.pan(mix(mix(m.from.x,m.to.x,enter),m.back.x,leave),
        mix(mix(m.from.y,m.to.y,enter),m.back.y,leave));
      f.setAttackZoom(1 + (m.zoom-1)*enter*(1-leave));
      if (time >= m.shot.end) {
        f.pan(m.back.x,m.back.y);
        f.setAttackZoom(1);
        this.motion = null;
      }
    } else {
      m.elapsed += dt;
      const t = ease(m.elapsed, m.duration);
      f.pan(mix(m.from.x,m.to.x,t), mix(m.from.y,m.to.y,t));
      if (t === 1) this.motion = null;
    }
  }
}
