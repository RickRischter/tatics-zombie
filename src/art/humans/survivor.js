import { box, sprite } from '../pixels.js';

const ink = '#211936';
const heroColors = {
  k: ink, h: '#593042', b: '#994733', c: '#d17739', g: '#ffba59',
  s: '#df8551', f: '#ffc181', l: '#ffe2a6', w: '#fff6d7', o: '#fa883f',
  r: '#ec4736', d: '#9a2540', j: '#354171', n: '#232246', a: '#6488ae',
  t: '#9dbbca', p: '#884330', y: '#ffd04d',
};

const hair = [
  '.........kkk...kk.....',
  '....kk..kcckkkcbk.....',
  '....kckkcgccbbcbkkk...',
  '...kkgcggcccbccbbbkk..',
  '..kcgcgcccbbbcchbbbk..',
  '.kbbccbbbccbbbhhbbckk.',
  '..kbbhbhbbhbbhbbhbbbk.',
  '.kbhhhhhhhhhhhhhhhhkk.',
  '..kddddrrrrooorrrrrrk.',
  '..krrrrrrrrrrrrrrrrdk.',
];
const face = [
  '..khhhhbhhfssshfsfhk..',
  '..khhkkhhffllffffffk..',
  '...hkffkhffkkffffkkk..',
  '...hksfkfffkkffffkkk..',
  '....kkhsfffkkffffkkk..',
  '.....khssfffffffllfk..',
  '......kkssffflfffsk...',
  '.......kkksssssksk....',
];
const backHair = [
  '..khbhbhbhhbhhhbhhhk..',
  '..khhhhhhhbhhbbhhhk...',
  '...khhhhhhhhhhhhhhkk..',
  '...kkhhbhhhhhhhhhfsk..',
  '....khhhhhhhhbhhhsk...',
  '.....khhhhhhkhhhkk....',
  '......kkhhkkshkkk.....',
  '.......kkkkkkkk.......',
];
const jacket = [
  '.....krrroooooorrdk...',
  '....kddrrrrrrrdddk....',
  '...kppkaddddddjjakk...',
  '...kypktaajrrknjatk...',
  '...kppkaajnjrkjjjjk...',
  '...kppkjjjjnjkjnnkk...',
  '...kppkknnknjkjkffk...',
  '....kkkffskkkkksfsk...',
  '......ksskpbybpk kk...',
  '.......kkknnnnkk......',
];
const backpack = [
  '.....krrroooooorrdk...',
  '....kddrrrrrrrdddk....',
  '...kkajjkkkkkkkjakk...',
  '...ktajkggggggbkatk...',
  '...kaajkcccccbbkjjk...',
  '...kjjjkbbbybbpkjkk...',
  '....knnkppkgkppkffk...',
  '.....kfkbbbbbppkfsk...',
  '.....kskkkkkkkkkkk....',
  '......kkknnnnnnk......',
];

const ivyColors = {
  ...heroColors, h: '#272344', b: '#433870', c: '#65569b', g: '#ad97de',
  r: '#24e6d5', d: '#177481', o: '#bbffec', j: '#337c76', a: '#57b5a4',
};

export function survivor(ctx, x, y, direction = 1, away = false, stride = 0, tick = 0, ivy = false) {
  const colors = ivy ? ivyColors : heroColors;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(direction, 1);
  const rect = (x, y, w, h, color) => box(ctx, x, y, w, h, colors[color]);
  for (const side of [-1, 1]) {
    const foot = side * (4 + stride);
    const lift = side * stride < -1 ? 1 : 0;
    rect(foot - 3, -10 - lift, 6, 9, 'k');
    rect(foot - 2, -10 - lift, 4, 5, 'j');
    rect(foot - 3, -4 - lift, 8, 4, 'k');
    rect(foot - 2, -4 - lift, 5, 2, 'p');
    rect(foot - 2, -4 - lift, 3, 1, 'c');
  }
  ctx.translate(0, Math.round(Math.sin(tick * 3) * .7) - (Math.abs(stride) > 1 ? 1 : 0));
  const flutter = Math.round(Math.sin(tick * 5));
  rect(-13,-28,8,4,'k'); rect(-16,-28 + flutter,5,3,'k');
  rect(-12,-27,6,2,'d'); rect(-15,-27 + flutter,5,1,'r');
  rect(-11,-27,4,5,'k'); rect(-10,-26,2,4,'r');
  sprite(ctx, -11, -36, hair, colors);
  sprite(ctx, -11, -26, away ? backHair : face, colors);
  sprite(ctx, -11, -19, away ? backpack : jacket, colors);
  ctx.restore();
}
