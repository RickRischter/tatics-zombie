import { surface, sprite, box, oval, randomSequence } from '../pixels.js';

export function rockSprite(variant = 0) {
  const canvas = surface(36, 28);
  const ctx = canvas.getContext('2d');
  const colors = {
    k: '#31384a', h: '#ecdfaf', l: '#bdc9b6', m: '#8ea59c',
    s: '#637680', d: '#45536a', a: '#a7bb5d', b: '#57814e',
  };
  if (variant === 1) {
    // Split granite with a narrow seam between the two exposed faces.
    sprite(ctx, 3, 4, [
      '...............kkkkkk........',
      '.............kkhhhhllkk......',
      '...........kkhhllllllmmk.....',
      '..........khllllllmmmmsk.....',
      '.........khllllmmmmmmsssk....',
      '........khllmmmmmmsmsssskk...',
      '.....kkkklmmssmmmmssssssdk...',
      '...kkhhlkkmsdssmmsssssssdk...',
      '..khlllmmskddssmssssssdddk...',
      '..klllmmmmskdsssssddssssddk..',
      '.klmmmmmmsskdssssdsddssdddk..',
      '.kmmmsmmsssdkdssdddddddddskk.',
      'kmmssssssssdkdsddddddsssdddk.',
      'kmssssdssdddkdddddddddssdddk.',
      'ksssddddddddkddddddddddddkk..',
      '.kkdddddddkkdddddkkkkkkkk....',
      '...kkkkkkkkkkkkkk............',
    ], colors);
    sprite(ctx, 17, 18, ['..kkkkk..','.khllmmk.','klmmmsssk','kmssssddk','.kkdddkk.','...kkk...'], colors);
    return canvas;
  }
  if (variant === 2) {
    // Low, weathered ledge with a chipped rim and loose chips.
    sprite(ctx, 1, 9, [
      '............kkkkkkkk.............',
      '.........kkkhhhhllllkk...........',
      '.......kkhhlllllllllmmkkk........',
      '.....kkhlllllmmlllllmmmmmkkk.....',
      '...kkhhllllmmmmssmmmmmmmmmmmk....',
      '..khllllmmmmsmmmmmmmmmmssssssk...',
      '.kllllmmssmmmmmmmssssssddddssk...',
      '.kmmmmmmmmsssssssdssssdddddddk...',
      'kmmssmsssssssdddddssddddssdddk...',
      'ksssssdddddddddsssssdddddssdddk..',
      '.kkdddddddsssssdddddddddddddkk...',
      '...kkkddddddddddddddddddkkkk.....',
      '......kkkkkkkkkkkkkkkkkk.........',
    ], colors);
    sprite(ctx, 24, 16, ['...kkkkk..','..khhllmk.','.kllmmmssk','kmmsmssddk','ksssssdddk','.kkddddkk.','...kkkk...'], colors);
    sprite(ctx, 7, 20, ['..kkk..','.kllmk.','kmsssdk','.kkkkk.'], colors);
    return canvas;
  }
  if (variant === 3) {
    // Rounded fieldstone with moss following the shoulder.
    sprite(ctx, 4, 5, [
      '.........kkkkkk............',
      '.......kkhhhaalkk..........',
      '.....kkhhllaaabmmkk........',
      '....khllaaaaabbllmmk.......',
      '...khaaaaaabbbllmmmsk......',
      '...kaaaabbbblllmmsmssk.....',
      '..kaabbabllmmmmsmmsssk.....',
      '..kbbllbmlmmmmmsmsssdsk....',
      '.klhlmmmmmmmssdsmmssddkk...',
      '.kllmmmmmmmsssdssssssddsk..',
      'klmmmmssmmsssdsssssssdddk..',
      'kmmsmmssmsssdssssssdddddk..',
      'kssmmsssssssdssssdddddddk..',
      '.kssssssddsdssddddddddkk...',
      '..kkdddddddddddddddkkk.....',
      '....kkkkkkkkkkkkkkk........',
    ], colors);
    sprite(ctx, 1, 17, ['...kkkk..','..khaalk.','.klbbmmsk','kmmsmssdk','kssddddk.','.kkkkkk..'], colors);
    sprite(ctx, 23, 18, ['..kkkkkk..','.khlllmmk.','klmmsssssk','kmssssdddk','.kkddddkk.','...kkkk...'], colors);
    return canvas;
  }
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
  const crowns = [
    [[30,41,17,13,2],[44,38,12,11,2],[15,38,13,11,3],[33,29,18,15,3],
      [17,25,10,9,4],[31,16,12,11,4],[41,23,9,9,3],[26,17,10,9,5],[26,32,9,7,4]],
    [[31,44,18,11,2],[19,37,12,13,3],[44,35,10,12,3],[32,28,15,12,4],
      [29,16,12,13,4],[23,23,9,8,5],[37,28,7,7,3]],
    [[32,43,20,10,2],[13,40,11,9,3],[47,41,10,8,3],[21,33,15,11,4],
      [39,33,16,9,3],[32,26,12,8,4],[13,32,9,6,5]],
    [[32,43,15,10,2],[17,38,14,12,2],[46,34,11,10,3],[35,28,13,16,3],
      [16,29,10,8,4],[43,19,10,9,4],[29,22,9,10,5]],
  ];
  for (const [x,y,w,h] of crowns[seed]) oval(ctx,x,y,w+1,h+1,palette[0]);
  for (const cluster of crowns[seed]) clump(...cluster);
  return canvas;
}
