import { box } from '../pixels.js';

export function zombieSprite(ctx, x, y, direction, step = 0, bob = 0, detailed = false, sway = 0) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(direction, 1);
  const rect = (x, y, w, h, color) => box(ctx, x, y, w, h, color);
  const dark = '#16132d';
  if (!detailed) rect(-10, -1, 21, 2, '#09091b');
  for (const side of [-1, 1]) {
    const foot = side * (4 + step);
    if (detailed) {
      rect(foot - 3, -11, 6, 10, dark);
      rect(foot - 3, -4, 8, 4, dark);
    }
    rect(foot - 2, -10, 4, 9, '#61507a');
    rect(foot - 2, -3, 6, detailed ? 2 : 3, '#ae7967');
  }
  ctx.translate(Math.round(sway), bob);
  if (detailed) {
    rect(-7,-20,15,13,dark); rect(5,-18,10,6,dark);
    rect(-10,-18,6,8,dark); rect(-3,-16,12,6,dark);
  }
  rect(-6,-19,13,11,'#437579'); rect(-4,-19,9,7,'#70aaa0'); rect(4,-17,10,4,'#80b85b');
  rect(-9,-34,19,16,dark); rect(-7,-35,15,18,dark);
  rect(-7,-32,16,12,'#83bf58'); rect(-5,-33,13,11,'#bdea72'); rect(-6,-34,8,3,'#526646');
  rect(-9,-26,3,5,'#83bf58'); rect(-3,-28,5,5,dark); rect(6,-28,3,5,dark);
  rect(-1,-27,2,2,'#fff3ba'); rect(7,-27,2,2,'#fff3ba'); rect(2,-22,6,2,dark); rect(3,-22,2,2,'white');
  rect(-6,-17,6,6,'#37616c'); rect(-2,-15,10,4,'#a9da65');
  if (detailed) {
    rect(-4,-35,3,2,'#283736'); rect(0,-34,3,2,'#283736');
    rect(-7,-29,2,5,'#519348'); rect(-4,-31,4,1,'#e4f79b');
    rect(6,-16,6,2,'#bdea72'); rect(-5,-16,3,1,'#619886');
    rect(0,-14,6,1,'#d0ed80'); rect(-4,-10,3,2,'#29516a');
  }
  ctx.restore();
}
