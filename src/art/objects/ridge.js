import { surface, sprite, box, oval, randomSequence } from '../pixels.js';

// Sample both shoulders in world coordinates so grass crosses tile boundaries.
export function dirtTile(ctx, tile, h, random, neighbors) {
  const colors = ['#ac593c','#c46b42','#d47e48','#e39253','#eda760','#f7c17c'];
  const [west,east,north,south] = neighbors;
  for (let dy = -h; dy < h; dy++) {
    const width = Math.round(28 * (1 - Math.abs(dy + .5) / h));
    for (let dx = -width; dx < width; dx++) {
      const x = (dx + .5) / 28, y = (dy + .5) / h;
      const along = tile.x + (y + x + 1) / 2;
      const across = tile.y + (y - x + 1) / 2;
      const u = along - tile.x, v = across - tile.y;
      const rough = .13 + .075*Math.sin(along*8+across*5) + .055*Math.sin(across*14-along*4) + random()*.09;
      const edge = Math.min(west?1:u,east?1:1-u,north?1:v,south?1:1-v) - rough;
      // The ruts follow a quarter circle into the uphill stretch.
      const distance = Math.hypot(Math.max(0,along-49), Math.max(0,across-17));
      const rut = Math.abs(Math.abs(distance - 7 + .14*Math.sin((along+across)*1.4)) - .94);
      const patch = Math.sin(along*3 + across) + Math.sin(across*9 + along);
      let tone = 2.6 + patch*.38 + random()*.9 - (rut < .115 ? 1.3 : 0);
      if (edge < .25) tone -= (.25 - edge) * 7;
      let color = colors[Math.max(0, Math.min(5, Math.floor(tone)))];
      if (edge < 0) {
        color = edge > -.14 ? (random()<.5 ? '#728135' : '#97a53c')
          : (random()<.13 ? '#a6ce53' : patch>0 ? '#8fc649' : '#86be46');
        if (random()<.028) box(ctx,28+dx,h+dy-3,1,3,'#628931');
      } else if (random()<.018) {
        color = random()<.5 ? '#a95036' : '#ffcc85';
        box(ctx,28+dx-1,h+dy,1,1,color);
      }
      box(ctx,28+dx,h+dy,1,1,color);
    }
  }
}

export function sparseTree(seed) {
  const canvas = surface(78,96), ctx = canvas.getContext('2d');
  const random = randomSequence(153+seed);
  function limb(x,y,tx,ty,w) {
    for (let i=0; i<=y-ty; i++) {
      const t=i/(y-ty);
      const px=x+(tx-x)*t+Math.sin(t*6)*w*.24;
      const size=Math.max(1,Math.round(w*(1-t*.65)));
      box(ctx,px-size/2-1,y-i,size+2,1,'#352638');
      box(ctx,px-size/2,y-i,size,1,'#88503b');
      box(ctx,px-size/2,y-i,1,1,'#cf955f');
    }
  }
  // Each crown grows out of a different fork.
  const [forkX,forkY,clusters] = [
    [34,52, [[13,33,10],[22,38,7],[25,18,11],[45,15,13],[57,20,9],[64,30,10],[38,31,7]]],
    [45,58, [[17,37,13],[28,29,8],[41,21,11],[56,12,10],[63,38,10],[46,42,8]]],
    [36,44, [[17,22,10],[31,13,13],[46,19,8],[58,30,12],[53,39,6],[29,37,9]]],
    [32,62, [[12,38,10],[26,30,12],[43,28,10],[58,23,11],[65,44,9],[45,48,10]]],
  ][seed];
  limb(39,89,forkX,forkY,6);
  for (const [cx,cy] of clusters) {
    const mid = Math.round((cx+forkX)/2);
    const joint = Math.round((cy+forkY)/2)+2;
    limb(forkX,forkY,mid,joint,3);
    limb(mid,joint,cx,cy,2);
  }
  const palette=['#234035','#365f3c','#5c8438','#849f3d','#b3c750','#dbdc71'];
  for (const [cx,cy,r] of clusters) {
    for (let i=0; i<r*9; i++) {
      const a=random()*Math.PI*2, d=Math.sqrt(random())*r;
      const x=cx+Math.cos(a)*d, y=cy+Math.sin(a)*d*.68;
      const index=Math.max(0,Math.min(5,Math.floor(1.2 + random()*3 - (y-cy)*.32)));
      box(ctx,x,y,random()<.5?2:3,2,palette[index]);
      if (random()<.22) box(ctx,x-1,y-1,1,3,palette[index]);
    }
  }
  return canvas;
}

export function fence(ctx,x,y,next,seed) {
  const lean = seed%5 === 0 ? 7 : seed%3 - 1;
  const height = seed%5 === 0 ? 14 : 23;
  if (next) {
    for (const strand of [7,13]) {
      if (strand===13 && seed%3===0) continue;
      const length = Math.max(28, Math.abs(next.x-x));
      for (let i=0;i<=length;i++) {
        const t=i/length;
        const px=x+(next.x-x)*t;
        const py=y+(next.y-y)*t-strand+3*Math.sin(t*Math.PI);
        box(ctx,px,py-1,1,3,'#384055');
        box(ctx,px,py,1,1,i%6===0 ? '#afbdce' : '#f4fcff');
        if (i===10 || i===21) {
          box(ctx,px-1,py-2,2,5,'#455069');
          box(ctx,px-1,py-2,1,2,'#ffffff');
          box(ctx,px,py,1,3,'#d6efff');
        }
      }
    }
  }
  for (let j=0;j<height;j++) {
    const px=x+lean*j/height;
    box(ctx,px-3,y-j,7,1,'#392432');
    box(ctx,px-2,y-j,4,1,'#8d5738');
    box(ctx,px-2,y-j,j%7?2:1,1,'#c58b53');
    if (j===7 || j===13) box(ctx,px-3,y-j,6,1,'#473441');
  }
  box(ctx,x+lean-2,y-height,5,2,'#edbe80');
}

export function backpack(ctx,x,y,bonus=false) {
  const colors = {
    k:'#201e32', d:'#3a3442', l:'#7b8090', w:'#f8f5db',
    ...(bonus ? { h:'#92d8ff', b:'#4193e5', m:'#3857a4', s:'#24356b',
      r:'#ffb28d', t:'#eb4c50', u:'#8d2941' } :
      { h:'#fff493', b:'#ffda32', m:'#e89b19', s:'#945021',
        r:'#edffae', t:'#b6d577', u:'#608646' }),
  };
  oval(ctx,x,y,15,5,'#27183170');
  sprite(ctx,x-13,y-30,[
    '..........kkkkkk..........',
    '.........kdkkkkdk.........',
    '.......kkkkkkkkkkkk.......',
    '......khhhhhbbbbbbmk......',
    '.....khbbbbbbbbbbbmkk.....',
    '.....khbbbbbbbbbmmmksk....',
    '....kkhbbbbbbbbmmmkkssk...',
    '...klkmmmmmmmmmmsskdksk...',
    '...kdksskkkkkkkkkkklksk...',
    '..kdkklkbbbbbbbbklkkdkk...',
    '..kdkklkhbbbbbbmklkkdmk...',
    '..kdkkwkkkkkkkkkkwkkdsk...',
    '..kkbkkkhhhbbbbmkkkksmk...',
    '..khbklkhbbbbbbmklkbbsk...',
    '..khmklkhbbwwbbmklkhbmk...',
    '..kbmklkhbbwwbbmklkhbmk...',
    '..kkkklkhbbbbbbmklkbbsk...',
    '..kbkkdkmbbbbbbmkdkkksk...',
    '..kmkkdkmmmmmmmmsdkbbsk...',
    '..kskkwkkkkkkkkkkwkmmkk...',
    '...kkkdssssssssssdksskk...',
    '..kkkkkkkkkkkkkkkkkkkkkk..',
    '.krrrrrkrrrrrrrrrkrrrrttk.',
    'krrtttrktrrrrrrrtkttruutuk',
    'kttttttktttttttttkttutttuk',
    'kttttttktttttttttkttututuk',
    'kuuuuuukuuuuuuuuukuuttttuk',
    '.kkkkkkkkkkkkkkkkkkkkkkkk.',
    '....kdssssssssssssssdk....',
    '....kkkkkkkkkkkkkkkkkk....',
  ],colors);
}

// Laterite lobes, with a pitted sunlit face and dark seams at the base.
export function termiteMound() {
  const canvas = surface(40,40);
  const ctx = canvas.getContext('2d');
  const random = randomSequence(731);
  const clay = ['#532d35','#843c2c','#ab4728','#cb5d2e','#df7a3d','#f39851','#ffb86b'];
  for (const [cx,base,r,h,lean] of [[25,32,11,24,-4],[16,33,10,31,3],[9,34,8,18,1],[24,35,9,21,-2]]) {
    for (let i=0;i<h;i++) {
      const t=i/h;
      const radius = Math.max(1,Math.round(r*Math.pow(1-t*t,.65)+random()-.5));
      const x = Math.round(cx+lean*t);
      for (let dx=-radius;dx<=radius;dx++) {
        const light = 3.1 + t*2.5 - dx/radius*1.8 - (random()<.10?2:0) + random()*.7;
        const tone = Math.abs(dx)===radius ? 0 : Math.min(6,Math.max(0,Math.floor(light)));
        box(ctx,x+dx,base-i,1,1,clay[tone]);
      }
    }
  }
  for (let i=0;i<18;i++) {
    const x=3+random()*32;
    box(ctx,x,33+random()*2,2,2,random()<.5 ? '#a2512a' : '#698236');
  }
  return canvas;
}
