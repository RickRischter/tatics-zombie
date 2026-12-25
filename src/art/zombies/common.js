import { box } from '../pixels.js';

// Cosmetic rolls are shared by the board and portraits, outside combat data.
const looks = new WeakMap();
const palettes = [
  // Skin shadow, skin light, shirt shadow, shirt light, trousers.
  ['#83bf58','#bdea72','#437579','#70aaa0','#61507a'],
  ['#80b968','#afe37b','#466e80','#719fa8','#56547a'],
  ['#92bd50','#cce576','#517771','#80ab93','#695378'],
];
const marks = [
  // Temple scratches, cheek wound, forearm scrape.
  [[-3,-30,2,1],[-4,-29,1,1],[-2,-29,2,1]],
  [[-5,-24,3,2],[-4,-22,1,1]],
  [[2,-14,2,1],[4,-13,2,1],[5,-12,1,1]],
];

export function zombieLook(unit) {
  if (!looks.has(unit)) {
    const roll = n => Math.floor(Math.random()*n);
    looks.set(unit, {
      skin:roll(3), palette:roll(3), mark:roll(4),
      medium:1.25 + Math.random()*1.35, short:0.25 + Math.random()*0.65,
      phase:Math.random()*Math.PI*2, quickPhase:Math.random()*Math.PI*2,
      rate:1.8 + Math.random()*0.6, quickRate:5.6 + Math.random()*3,
    });
  }
  return looks.get(unit);
}

export function zombieSway(look, time) {
  return look.medium*Math.sin(time*look.rate + look.phase) +
    look.short*Math.sin(time*look.quickRate + look.quickPhase);
}


export function zombieSprite(ctx, x, y, direction, step = 0, bob = 0, detailed = false, sway = 0, jaw = 0, attacking = false, look = null) {
  const [skinShade,skinLight,shirtShade,shirtLight,pants] = palettes[look?.palette ?? 0];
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
    rect(foot - 2, -10, 4, 9, pants);
    rect(foot - 2, -3, 6, detailed ? 2 : 3, '#ae7967');
  }
  ctx.translate(Math.round(sway), bob);
  if (detailed) {
    rect(-7,-20,15,13,dark); if (!attacking) rect(5,-18,10,6,dark);
    rect(-10,-18,6,8,dark); rect(-3,-16,12,6,dark);
  }
  rect(-6,-19,13,11,shirtShade); rect(-4,-19,9,7,shirtLight); if (!attacking) rect(4,-17,10,4,'#80b85b');
  rect(-9,-34,19,16,dark); rect(-7,-35,15,18,dark);
  rect(-7,-32,16,12,skinShade); rect(-5,-33,13,11,skinLight); rect(-6,-34,8,3,'#526646');
  rect(-9,-26,3,5,skinShade); rect(-3,-28,5,5,dark); rect(6,-28,3,5,dark);
  rect(-1,-27,2,2,'#fff3ba'); rect(7,-27,2,2,'#fff3ba'); rect(2,-22,6,2,dark); rect(3,-22,2,2,'white');
  rect(-6,-17,6,6,'#37616c'); rect(-2,-15,10,4,'#a9da65');
  if (detailed) {
    rect(-4,-35,3,2,'#283736'); rect(0,-34,3,2,'#283736');
    rect(-7,-29,2,5,'#519348'); rect(-4,-31,4,1,'#e4f79b');
    rect(6,-16,6,2,skinLight); rect(-5,-16,3,1,'#619886');
    rect(0,-14,6,1,'#d0ed80'); rect(-4,-10,3,2,'#29516a');
  }
  if (look?.skin === 1) {
    // Shaggy fringe and a frayed sleeveless vest.
    rect(-8,-36,13,4,dark); rect(-9,-34,4,7,dark);
    rect(-7,-35,10,3,'#514143'); rect(-7,-33,3,6,'#42363e');
    rect(-3,-33,3,2,'#42363e'); rect(2,-33,3,3,'#42363e');
    rect(-6,-17,4,8,'#34485a'); rect(-5,-16,1,5,shirtLight);
    rect(-2,-11,6,2,shirtShade); rect(3,-10,3,3,'#34485a');
  } else if (look?.skin === 2) {
    // Bald crown, sparse side hair and a ripped striped shirt.
    rect(-6,-35,11,2,dark); rect(-6,-34,11,3,skinShade);
    rect(-4,-34,8,3,skinLight); rect(-3,-33,4,1,'#e4f79b');
    rect(-9,-32,3,6,'#485545'); rect(-8,-33,2,2,'#7a8462');
    rect(-5,-21,6,2,'#53684c'); rect(-3,-19,5,2,'#485545');
    rect(-6,-14,4,2,shirtLight); rect(-6,-10,11,1,shirtLight);
    rect(-5,-9,2,3,shirtShade);
  }
  const mark = marks[look?.mark];
  if (mark) {
    for (const [mx,my,w,h] of mark) rect(mx,my,w,h,'#9e3940');
    rect(mark[0][0],mark[0][1],1,1,'#ed6550');
  }
  if (jaw) {
    rect(1,-23,9,jaw+3,dark);
    rect(2,-22,6,jaw,'#9c3348');
    rect(2,-23,2,2,'#fff6cf');
    rect(7,-23,2,2,'#fff6cf');
    rect(1,-21+jaw,8,2,'#9abb45');
    rect(5,-22+jaw,2,1,'#fff6cf');
  }
  ctx.restore();
}
