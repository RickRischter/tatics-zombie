import { surface, sprite, box, oval, randomSequence } from '../pixels.js';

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
