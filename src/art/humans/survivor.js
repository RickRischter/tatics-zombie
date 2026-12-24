import { box, sprite } from '../pixels.js';

const ink = '#211936';
const sweat = [
  '....k....',
  '...kck...',
  '...kck...',
  '..kccbk..',
  '..kwcbk..',
  '.kwccbbk.',
  'kwccbbbbk',
  'kwccbbbbk',
  'kcbbbbbdk',
  '.kbbbbdk.',
  '..kdddk..',
  '...kkk...',
];
const sweatColors = { k:ink, w:'#ffffff', c:'#8cffff', b:'#28c5ff', d:'#2673ce' };

export function drawSweat(ctx, x, y, drops) {
  for (let i=0; i<drops; i++) {
    sprite(ctx,x-4+(2*i-drops+1)*5,y,sweat,sweatColors);
  }
}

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

const liaColors = {
  ...heroColors, h: '#272344', b: '#433870', c: '#65569b', g: '#ad97de',
  r: '#24e6d5', d: '#177481', o: '#bbffec', j: '#337c76', a: '#57b5a4',
};

// Raul wears a faded canvas hat and a heavy ochre work coat.
const raulColors = {
  ...heroColors, h:'#32232a', b:'#55373a', c:'#99653b', g:'#ffc57a',
  r:'#d69130', d:'#93442d', o:'#ffdf76', j:'#565637', a:'#ac9a51',
  s:'#ac5838', f:'#db8752', l:'#ffbc7a',
};
const hat = [
  '......kkkkkkkkkk......',
  '....kkgggccccccck.....',
  '....kgccccccbcccbk....',
  '...kgccccccccccbbk....',
  '...kbbhhhhhhhhhhhk....',
  '...khhhhhhhhhhhhbk....',
  '.kkggggggggccccccckkk.',
  'kggccccccccccccccbbcck',
  'kbbbbbbbbbbbbbbbbbbbbk',
  '.kkkkkkkkkkkkkkkkkkkk.',
];
const beard = [
  '..khhhhbhhfssshfsfhk..',
  '..khhkkhhffllffffffk..',
  '...hkffkhffkkffffkkk..',
  '...hksfkhffkkffffkkk..',
  '....kkhbhfffssffsfhk..',
  '.....khbhbbhhhhhhhbk..',
  '.....kkhbhhhffsshhk...',
  '......khbhbhhhhhbhk...',
  '.......khhhhhhhhhk....',
  '........kkkkkkkkk.....',
];
const ponytail = [
  '...kkkkkk..',
  '..kccbbbhk.',
  '.kcbbbhhhhk',
  '.kbbhhhhhkk',
  '.kbhhhkkk..',
  'kcbhhk.....',
  'kcbhhk.....',
  'kbbbhhk....',
  '.kbbbhhk...',
  '..kkbhhk...',
  '....kkk....',
];
const fringe = [
  '........kkkkkkk.......',
  '......kkcccccbbkk.....',
  '....kkccggccbbbbbk....',
  '...kccggcccbccbbbhk...',
  '..kccccccccbbcbbbbhk..',
  '..kccbbbbbbhhbbbhbhk..',
  '.kcbbbcbhhhhhbbhbbhk..',
  '.kbbbbhhhhhbbhffhbhk..',
  '.kbbhhhhhhbbhffffhhk..',
  '..khhhhhbbhhffffffhk..',
];

export function survivor(ctx, x, y, direction = 1, away = false, stride = 0, tick = 0, name = 'Finn') {
  const raul = name === 'Raul', lia = name === 'Lia';
  const colors = raul ? raulColors : lia ? liaColors : heroColors;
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
  if (lia) {
    sprite(ctx,-17,-32 + flutter,ponytail,colors);
    rect(-11,-30,3,5,'r');
    rect(-10,-29,1,3,'o');
  } else if (raul) {
    ctx.translate(0,-2);
    rect(-9,-18,18,10,'k');
    rect(-8,-17,16,6,'j');
  } else {
    rect(-13,-28,8,4,'k'); rect(-16,-28 + flutter,5,3,'k');
    rect(-12,-27,6,2,'d'); rect(-15,-27 + flutter,5,1,'r');
    rect(-11,-27,4,5,'k'); rect(-10,-26,2,4,'r');
  }
  if (raul) sprite(ctx, -11, -19, away ? backpack : jacket, colors);
  sprite(ctx, -11, -26, away ? backHair : raul ? beard : face, colors);
  sprite(ctx, -11, -36, raul ? hat : lia ? fringe : hair, colors);
  if (!raul) sprite(ctx, -11, -19, away ? backpack : jacket, colors);
  if (lia && !away) rect(-5,-21,2,2,'y');
  ctx.restore();
}
