import { box } from '../art/pixels.js';
import { wind } from '../core/wind.js';

// Meadow Ridge butterfly references from southern Minas Gerais, Brazil.
// Vieira et al. (2020), Nature and Conservation 13(2). Names follow the survey.
const wings = [
  // Tegosa claudina (Nymphalidae) — orange wings with dark borders.
  // The most frequently observed species in the survey. See Table 2.
  // https://portal.ifs.ifsuldeminas.edu.br/arquivos/paginas/menu_publica%C3%A7%C3%B5es_artigos_cient%C3%ADficos/Artigo_-_Borboletas.pdf#page=6
  ['#502637','#ff8431','#ffcd74'],
  // Mechanitis polymnia casabranca (Nymphalidae) — elongated wings with
  // black, orange and cream markings. Figure 1 shows a pair from Rio Machado.
  // https://portal.ifs.ifsuldeminas.edu.br/arquivos/paginas/menu_publica%C3%A7%C3%B5es_artigos_cient%C3%ADficos/Artigo_-_Borboletas.pdf#page=4
  ['#261c32','#ff9234','#fff1a2'],
  // Lemon-yellow sulphur (Pieridae). The original palette represents the family.
  // Eurema deva deva is a regional example for future art studies (Table 2).
  // https://portal.ifs.ifsuldeminas.edu.br/arquivos/paginas/menu_publica%C3%A7%C3%B5es_artigos_cient%C3%ADficos/Artigo_-_Borboletas.pdf#page=7
  ['#686026','#ffe942','#ffffb2'],
];

function butterfly(ctx, b) {
  const [edge, color, tip] = wings[b.type];
  const w = 1 + Math.round((1 + Math.sin(b.age*b.flap))*1.6);
  const y = b.y + 3*Math.sin(b.age*7);
  box(ctx,b.x,y-1,1,4,'#341f35');
  for (const side of [-1,1]) {
    const left = side < 0 ? b.x-w : b.x+1;
    const h = b.type === 1 ? 5 : 4;
    box(ctx,left,y-h,w,h,edge);
    box(ctx,left+(side < 0 ? 1 : 0),y-h+1,Math.max(1,w-1),h-1,color);
    box(ctx,b.x+side*w,y-h+1,1,2,tip);
    box(ctx,b.x+side*Math.ceil(w/2)-1,y,3,2,b.type === 1 ? edge : color);
    if (b.type === 1) box(ctx,b.x+side*2,y,1,1,color);
  }
}

const between = ([min, max]) => min + Math.random() * (max - min);

export class Butterflies {
  swarm = [];
  delay = 0;

  draw(ctx, width, height, dt, field) {
    const m = wind.motion;
    if (!m || !width || !height) return;
    this.delay -= dt;
    if (this.delay <= 0 && this.swarm.length < m.butterflyCount) {
      this.delay = between(m.butterflySpawnSeconds);
      // Only the birth location favors visible terrain. Flight stays in world space.
      const visible = field?.positions.filter(p => {
        const x = p.x + field.offsetX, y = p.y + field.offsetY - 24;
        return x > 12 && x < field.canvas.width-12 && y > 12 && y < field.canvas.height-12;
      });
      const sites = visible?.length ? visible : field?.positions;
      const site = sites?.[Math.floor(Math.random()*sites.length)];
      this.swarm.push({ x: site ? site.x : width*(.08+.6*Math.random()),
        y: site ? site.y-24 : height*(.2+.6*Math.random()),
        age: 0, life: between(m.butterflyLifeSeconds), type: Math.floor(Math.random()*3),
        flap: 24+Math.random()*12, vx: 0, vy: 0 });
    }
    ctx.save();
    for (let i=this.swarm.length-1; i>=0; i--) {
      const b = this.swarm[i];
      b.age += dt;
      const fade = m.particleFadeSeconds;
      if (i >= m.butterflyCount)
        b.life = Math.min(b.life, b.age + fade);
      if (b.age >= b.life) { this.swarm.splice(i,1); continue; }
      // Damped Brownian velocity with a separate downwind drift.
      const wander = () => (Math.random()-.5)*185*Math.sqrt(dt);
      b.vx += wander() - 2.5*b.vx*dt;
      b.vy += wander() - 2.5*b.vy*dt;
      // A gust pushes the butterfly sideways until it compensates in flight.
      // Keep the random flight path separate so sustained wind cannot sweep it away.
      const offset = b.offset ?? 0;
      const home = b.x - offset;
      const maxOffset = Math.min(width*.22, m.butterflyWindPxPerSec*.35);
      b.offset = offset + (wind.speed*maxOffset - offset)*Math.min(1,dt/.35);
      const left = width*.05, right = width*.95 - maxOffset;
      const top = height*.12, bottom = height*.88;
      const x = home + b.vx*dt, y = b.y + b.vy*dt;
      if (x < left || x > right) b.vx = -b.vx;
      if (y < top || y > bottom) b.vy = -b.vy;
      b.x = Math.max(left,Math.min(right,x)) + b.offset;
      b.y = Math.max(top,Math.min(bottom,y));
      ctx.globalAlpha = fade ? Math.min(1,b.age/fade,(b.life-b.age)/fade) : 1;
      butterfly(ctx,b);
    }
    ctx.restore();
  }
}
