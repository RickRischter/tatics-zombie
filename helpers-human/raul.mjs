// Run with node helpers-human/raul.mjs from the repository root.
import { writeFileSync } from 'node:fs';
import { Battle } from '../src/core/tactics.js';
import { raul } from '../src/core/missions.js';

const rows=['policy,turn,actor,action,AP left,ST before,ST after,Raul HP,x,y,enemies,wave,result'];
for (const policy of ['rush','conserve','doorway']) {
  const b=new Battle(3,Math.random,raul);
  const hero=b.active;
  const log=(action,before)=>{
    const {x,y}=b.tiles[hero.position];
    rows.push([policy,b.turn,b.active.name,action,b.actions,before,hero.stamina,hero.hp,x,y,
      b.living.filter(u=>u.enemy).length,b.waveState,b.outcome].join(','));
  };
  const attack=key=>{
    b.select(b.targets[0].position);
    if (key && !b.chooseAttack(key)) throw Error(key);
    const before=hero.stamina;
    const hit=b.strike();
    log(key ?? hit.defense.name,before);
  };
  const move=(x,count)=>{
    b.select(raul.tileAt(x,3).id);
    if(count && !b.chooseMovement(count)) throw Error('Invalid split at '+x);
    const before=hero.stamina, split=b.moveKey;
    if(!b.move()) throw Error('Cannot reach '+x);
    log('move '+split,before);
  };
  while(!b.outcome && b.turn<=35) {
    if (b.active.enemy) {
      while(!b.actionsComplete && !b.outcome) {
        if(b.targets.length) attack();
        else log(b.pursue()?'approach':'wait',hero.stamina);
      }
    } else {
      while(!b.actionsComplete && !b.outcome) {
        if (b.targets.length) {
          b.select(b.targets[0].position);
          const choice=(policy==='rush'?['normal','weak']:['precise']).find(k=>b.attackOptions.some(a=>a.key===k));
          if (!choice) break;
          attack(choice);
        } else {
          const waiting=policy==='doorway' && (b.living.length>1 || b.waveState==='warned');
          if(policy==='conserve' && hero.stamina<120) break;
          const max=waiting ? (b.waveState==='hidden'?1:7) : 13;
          const x=b.tiles[hero.position].x;
          let dest=max;
          while(dest>x && !b.routes.has(raul.tileAt(dest,3).id)) dest--;
          if(dest<=x) break;
          move(dest);
        }
      }
    }
    if(!b.outcome) {
      if (!b.active.enemy) log('pass +'+b.passRecovery,hero.stamina);
      b.endTurn();
    }
  }
  console.log(policy,rows.at(-1));
}
writeFileSync(new URL('../docs/house_tutorials/raul.csv',import.meta.url),rows.join('\n')+'\n');
