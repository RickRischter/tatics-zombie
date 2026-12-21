import { box, oval, zombieSprite } from '../art/index.js';

export function opening(canvas) {
  const ctx = canvas.getContext('2d');
  let width, x, y, targetX, targetY, direction = 1, auto = true, t = 0;
  const rect = (...args) => box(ctx, ...args);

  function reset() {
    canvas.height = 240;
    width = canvas.width = Math.max(80, Math.round(240 * canvas.clientWidth / canvas.clientHeight));
    x = width * .4;
    y = targetY = 170;
    targetX = width * .75;
    auto = true;
  }

  canvas.onpointerdown = event => {
    auto = false;
    targetX = Math.max(12, Math.min(width - 12, event.clientX * width / canvas.clientWidth));
    targetY = Math.max(70, Math.min(191, event.clientY * 240 / canvas.clientHeight));
  };

  function draw(dt) {
    t += dt;
    const distance = Math.hypot(targetX - x, targetY - y);
    if (distance > .1) {
      const f = Math.min(1, dt * 44 / distance);
      if (Math.abs(targetX - x) > 1) direction = Math.sign(targetX - x);
      x += (targetX - x) * f;
      y += (targetY - y) * f;
    } else if (auto) targetX = width - targetX;

    const sky = ctx.createLinearGradient(0, 0, 0, 150);
    ['#151332','#423373','#b95679','#ffac69'].forEach((v, i) => sky.addColorStop(i / 3, v));
    rect(0, 0, width, 150, sky);
    for (let i = 1; i < width / 3; i++) {
      rect(i * 73 % width, i * i * 17 % 98, 1, 1, Math.sin(t * 2 + i) > .3 ? '#fff3bb' : '#9573a1');
    }
    oval(ctx, width * .72, 84, 27, 27, '#ffb880');
    oval(ctx, width * .72, 84, 24, 24, '#ffdf99');
    for (let i = 0; i < 5; i++) {
      const a = width + 45 - (t * 8 + i * 97) % (width + 60);
      const b = 75 + 12 * Math.sin(i * 5 + t * .5);
      rect(a, b, 3, 2, '#241735');
      for (const j of [-1, 1]) rect(a + 3 * j, b + Math.round(Math.sin(t * 6 + i) * 2), 3, 1, '#241735');
    }
    for (let i = 0; i < width; i += 9) {
      const h = 10 + Math.round(11 * Math.sin(i * 7) + 7 * Math.cos(i));
      rect(i, 138 - h, 10, 30 + h, '#623254');
      rect(i + 2, 141 - h, 1, 2, '#ffab71');
    }
    const dark = '#16132d';
    rect(0, 149, width, 100, dark);
    for (let i = 0; i < width; i += 4) rect(i, 145 + Math.sin(i) * 2, 4, 7, dark);
    for (let i = 5; i < width; i += 31) {
      const b = 125 + Math.sin(i) * 7;
      if (i % 2) {
        rect(i, b, 4, 32, dark); rect(i - 5, b + 6, 14, 4, dark);
      } else {
        oval(ctx, i, b + 8, 6, 6, dark); rect(i - 6, b + 8, 13, 24, dark);
        rect(i - 3, b + 9, 6, 1, '#493252');
      }
    }
    for (let i = 0; i < width; i++) rect(i * 37 % width, 151 + i * i % 47, 3, 1, '#29203e');
    if (!auto && distance > 3) {
      for (const j of [-1, 1]) {
        rect(targetX + j * 5 - 1, targetY, 3, 1, '#cdfb66');
        rect(targetX, targetY + j * 5 - 1, 1, 3, '#cdfb66');
      }
    }
    const walking = distance > .1;
    zombieSprite(ctx, x, y, direction, walking ? Math.round(Math.sin(t * 10) * 3) : 0,
      Math.round(Math.sin(t * (walking ? 10 : 3))));
  }
  return { reset, draw };
}
