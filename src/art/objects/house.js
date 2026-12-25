import { box, surface } from '../pixels.js';

// Painted cement tiles. Sample the pattern in room coordinates before projection.
export function houseTile(tile,h) {
  const canvas = surface(56,2*h+10), ctx = canvas.getContext('2d');
  if (tile.object) return canvas;
  const hall = tile.mark==='D' || tile.x<7 && tile.y===3;
  for (let y=0;y<2*h;y++) for (let x=0;x<56;x++) {
    const u=(y+.5)/h-1, v=(x+.5)/28-1;
    const a=(u+v+1)/2, b=(u-v+1)/2;
    if (a<0 || a>=1 || b<0 || b>=1) continue;
    const i=Math.abs(a*2%1-.5), j=Math.abs(b*2%1-.5);
    const cream = (tile.id+x*17+y*29)%37<3 ? '#d3b48b' : '#e9ce9e';
    const ink = hall ? '#9b4939' : '#356572';
    let color = i>.46 || j>.46 ? '#987e68' :
      i+j>.72 || i+j<.13 ? ink :
      Math.abs(i+j-.38)<.05 ? '#b47b52' :
      Math.min(i,j)<.09 && Math.max(i,j)<.26 ? ink : cream;
    if (tile.mark==='T' && a<.16) color=a<.04?'#523039':'#bd7941';
    box(ctx,x,y,1,1,color);
    if (y>=h) {
      box(ctx,x,y+1,1,8,'#593738');
      box(ctx,x,y+1,1,2,'#ad7146');
    }
  }
  return canvas;
}

// Cutaway walls run along the rear edges, leaving both near faces open.
export function houseEdges(ctx,tile,x,y,h,tileAt) {
  for (const side of [-1,1]) {
    const back=side<0 ? tileAt(tile.x-1,tile.y) : tileAt(tile.x,tile.y-1);
    if (back && !back.object) continue;
    const diagonal=tileAt(tile.x-1,tile.y-1);
    if (diagonal && !diagonal.object) continue;
    const shelf=back?.object==='shelf';
    const window=!shelf && (tile.x+tile.y)%3===0;
    const decor=(tile.x+tile.y)%6;
    const paint=side<0?'#cfad80':'#efd4a4';
    const wood='#573337', trim='#226066';
    // Shorten freestanding partitions near another aisle.
    const beyond=side<0 ? tileAt(tile.x-2,tile.y) : tileAt(tile.x,tile.y-2);
    const height=beyond && !beyond.object ? 14 : 37;
    for(let i=0;i<28;i++) {
      const X=x+(side<0?-i-1:i), Y=y-h+Math.round(i*h/28);
      const stripe=(base,n,c)=>box(ctx,X,Y-base,1,n,c);
      stripe(height,height,paint);
      stripe(height+2,3,wood); stripe(height+2,1,'#cd9054');
      stripe(7,7,trim); stripe(7,1,'#61a091'); stripe(2,2,'#283443');
      if (i<2 || i>25) stripe(height,height,wood);
      if (height<20) continue;
      if (shelf) {
        stripe(34,31,wood);
        if(i>2 && i<25) stripe(32,27,'#392731');
        for(const base of [6,16,26]) {
          stripe(base,2,'#bd7543');
          const k=(i-3)%7;
          if(i>=3 && i<24 && k<5) {
            const jar=['#b45336','#d6aa68','#598a77'][(Math.floor((i-3)/7)+base+tile.id)%3];
            stripe(base+6,6,k===0?'#f3c78d':jar);
            if(k>0 && k<4) stripe(base+8,2,'#ecd19a');
          }
        }
      } else if (window && i>=5 && i<23) {
        stripe(32,22,trim);
        if(i>6 && i<21 && i!==13 && i!==14) {
          stripe(30,8,'#ffa968'); stripe(21,8,'#eb8050');
          stripe(15+(i*7%4),3,'#97505a');
        }
        stripe(11,2,wood);
      } else if (!window && decor===2 && i>3 && i<24) {
        // A narrow wooden ledge with a clay water filter and an enamel mug.
        stripe(12,2,wood);
        if(i>=6 && i<16) {
          stripe(26,14,i<9?'#e19b54':'#a44e35');
          stripe(27,2,wood); stripe(20,1,'#763934');
          if(i===11 || i===12) stripe(17,2,'#f3d591');
        } else if(i>=17 && i<23) {
          stripe(17,5,'#fff0c6'); stripe(18,1,trim);
        }
      } else if (!window && decor===4 && i>=5 && i<=22) {
        stripe(28,2,wood);
        if(i%6===0) stripe(26,6,'#56383c');
        if(i>=8 && i<18) stripe(21-Math.floor(Math.abs(i-13)/3),7,i%3?'#994d31':'#c67242');
      } else if (!window && decor===1 && i>=8 && i<=19) {
        stripe(26,12,wood); stripe(25,9,'#c49165');
        if(i>9 && i<18) {
          stripe(24,7,'#edbf7c'); stripe(19+i%3,3,'#497170');
        }
      }
    }
  }
}
