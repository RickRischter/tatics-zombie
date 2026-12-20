// All artwork is drawn on a low resolution pixel grid.
export function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function box(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

export function oval(ctx, x, y, rx, ry, color) {
  for (let i = -ry; i <= ry; i++) {
    const half = Math.round(rx * Math.sqrt(1 - (i / ry) ** 2));
    box(ctx, x - half, y + i, half * 2 + 1, 1, color);
  }
}

function sprite(ctx, x, y, rows, colors) {
  for (let v = 0; v < rows.length; v++) {
    const row = rows[v];
    for (let u = 0; u < row.length; u++) {
      const color = colors[row[u]];
      if (color) box(ctx, x + u, y + v, 1, 1, color);
    }
  }
}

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

export function zombieSprite(ctx, x, y, direction, step = 0, bob = 0, detailed = false) {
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
  ctx.translate(0, bob);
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

export function rockSprite() {
  const canvas = surface(36, 28);
  const ctx = canvas.getContext('2d');
  const colors = {
    k: '#31384a', h: '#ecdfaf', l: '#bdc9b6', m: '#8ea59c',
    s: '#637680', d: '#45536a', a: '#a7bb5d', b: '#57814e',
  };
  sprite(ctx, 2, 6, [
    '..........kkkkkkkk..........',
    '........kkhhhhlllmkk........',
    '......kkhhhhlllllllmkk......',
    '.....khhllllllmmmmmmssk.....',
    '....khllllllmmmmmssmsssk....',
    '....kllllmmmsssssssmsssk....',
    '...klllhmmssssdssssmmsssk...',
    '...klllmmsmsssdssssssddsk...',
    '..klllmmsmmsssdsssssdddddkk.',
    '..kllmmsmmsssdssssssdddddsk.',
    '.kmmmsssssssdssssssdddddddk.',
    '.kmsssssssssdsssssdddddddk..',
    '.ksssssddssdsssddddddddkk...',
    '..kksssddddddddddddkkkb.....',
    '....kkdddbddddddkkkb........',
    '......kkkkkkkkkkb...........',
  ], colors);
  sprite(ctx, 23, 17, ['...kkk...','..khhlkk.','.khllmssk','kllmmsssk','kmsddddk.','.kkkkkk..'], colors);
  sprite(ctx, 3, 19, ['..kkk..','.khhlk.','klmmssk','kmsssdk','.kkkkk.'], colors);
  return canvas;
}

// A canopy is a stack of jagged foliage clusters, lit from the upper left.
export function treeSprite(seed) {
  const canvas = surface(62, 78);
  const ctx = canvas.getContext('2d');
  const random = randomSequence(seed + 31);
  const bark = { k:'#292337', s:'#633740', b:'#955137', l:'#e19347', h:'#ffbf5b' };
  sprite(ctx, 17, 45, [
    'kbbbkk.....kblbbskk.......kk',
    '.kblbbk....kblbbssk.....kbbk',
    '..kblbbk...kblbbssk....kbbsk',
    '...kblbbkk.kblbbssk..kkbbs k',
    '....kbllbbkkblbbssk.kbbssk..',
    '.....kbbllbbblbbsskkbbskk...',
    '......kkbblbblbbssbbs kk....',
    '........kkbbbllbssbskk......',
    '..........kbblbbsssk........',
    '..........kbblbbssk.........',
    '..........kblhbbssk.........',
    '..........kblhbbssk.........',
    '..........kblbbbssk.........',
    '..........klbbbbssk.........',
    '..........klbbbsbsk.........',
    '..........klbbbsbsk.........',
    '..........klbbbsbsk.........',
    '.........kblbbssbsk.........',
    '.........klbbsssbssk........',
    '........kblbbssbbs sk.......',
    '.......kblbbbbbbbsssk.......',
    '.....kkbbbbblbbssbbsskk.....',
    '....kbbsbkbllbbsskbbsssk....',
    '...ksskk.kbbbsssk.kkksssk...',
    '....kk..kbbs skk.....kkk....',
    '.......ksskkk...............',
    '........kk..................',
  ], bark);
  const palette = seed % 2 ?
    ['#182e3a','#175045','#24704c','#419346','#72b840','#a7d64c','#dfec71'] :
    ['#182e3a','#174944','#21714f','#3c984d','#75bf46','#abd54a','#daec71'];
  function clump(cx, cy, rx, ry, tone) {
    for (let y = -ry; y <= ry; y += 2) {
      const width = Math.round(Math.sqrt(1 - (y / ry) ** 2) * rx);
      const left = -width + Math.round(random() * 3);
      const right = width + Math.round(random() * 3);
      for (let x = left; x <= right; x += 3) {
        const shade = (-.85 * x / rx - 1.55 * y / ry) + random() * 1.5 - .8;
        const col = Math.min(6, Math.max(1, Math.round(tone + shade)));
        box(ctx, cx + x, cy + y, 3, 2, palette[col]);
        if (random() < .32) box(ctx, cx + x, cy + y - 1, 2, 1, palette[Math.min(6, col + 1)]);
      }
    }
  }
  for (const [x,y,w,h] of [[30,29,20,22],[16,38,13,12],[44,38,13,13],[31,43,17,11],[21,25,13,15]]) {
    oval(ctx, x, y, w + 1, h + 1, palette[0]);
  }
  clump(30,41,17,13,2); clump(44,38,12,11,2); clump(15,38,13,11,3);
  clump(33,29,18,15,3); clump(17,25,10,9,4); clump(31,16,12,11,4);
  clump(41,23,9,9,3); clump(26,17,10,9,5); clump(26,32,9,7,4);
  return canvas;
}
