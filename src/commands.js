import { balance, capacity, maxActions } from './core/fatigue.js';

const el = id => document.getElementById(id);

export function showResources(unit) {
  el('name').textContent = unit.name;
  el('hp').textContent = unit.hp;
  el('ap').textContent = unit.actions + ' / ' + maxActions(unit) + ' AP';
  el('reserve').hidden = unit.enemy;
  if (unit.enemy) return;
  const { stamina, yellow, red } = unit;
  const cap = capacity(unit);
  for (const [id,n] of Object.entries({green:stamina,yellow,red})) {
    el(id).style.width = (100*n/balance.survivor.capacity)+'%';
  }
  el('stamina').textContent = stamina + '/' + cap + ' ST';
  el('daily').textContent = '◆' + yellow;
  el('exhaustion').textContent = '◆' + red;
  el('reserve').title = 'Stamina ' + stamina + '/' + cap + ' · Daily fatigue ' + yellow + ' · Exhaustion ' + red;
  el('reserve').setAttribute('aria-label',el('reserve').title);
}

function choice(container, html, selected, onClick) {
  const button = document.createElement('button');
  button.innerHTML = html;
  button.setAttribute('aria-pressed',String(selected));
  button.onclick = onClick;
  container.append(button);
  return button;
}

export function showPlans(unit, select) {
  const list = el('defense-choices');
  list.replaceChildren();
  for (const key of balance.fallback) {
    const d = balance.defenses[key];
    const cells = d.cost.map((cost,i) => '<span>−' + cost + ' ST · −' + (d.loss ?? balance.zombie.damage)[i] + ' HP</span>');
    const button = choice(list,'<b>'+d.name+'</b>'+cells.join(''),unit.defense===key,()=>select(key));
    button.className = 'plan-grid';
  }
  const {minimum,counter} = balance.defenses.counter;
  el('defense-help').textContent = 'Counter needs ' + minimum + ' ST and deals ' + counter +
    ' damage. Keep ST in reserve. If short, use the next affordable row below.';
}

export function showStaminaPreview(battle, attack) {
  const move = battle.movement;
  const preview = el('stamina-preview');
  preview.hidden = !move && !attack;
  if (preview.hidden) return;
  const { stamina, yellow, red, name } = battle.active;
  const cost = (move?.cost ?? 0) + (attack?.cost ?? 0);
  const actions = battle.actions - (move?.count ?? 0) - Number(!!attack);
  el('preview-name').textContent = name;
  el('preview-ap').textContent = actions + ' AP left';
  el('st-before').textContent = stamina;
  el('st-after').textContent = stamina - cost;
  const portions = { kept:stamina-cost, spent:cost, fatigue:yellow, exhaustion:red };
  for (const [key,value] of Object.entries(portions)) {
    el('st-'+key).style.width = (100*value/balance.survivor.capacity)+'%';
  }
}

export function showChoices(battle, enabled, select) {
  const movement = el('move-choices'), attacks = el('attack-choices');
  movement.replaceChildren();
  attacks.replaceChildren();
  if (enabled) {
    for (const {key,count,cost,segments} of battle.moveOptions) {
      const label = '<b>'+count+' AP · '+key+'</b><small>'+cost+' ST</small>';
      const button = choice(movement,label,key===battle.moveKey,()=>{
        if (battle.chooseMovement(count,key)) select('move-'+key);
      });
      const names = segments.map(steps => balance.survivor.movement[steps-1].name);
      button.title = names.join(' + ') + ' · ' + cost + ' ST';
    }
    for (const a of battle.attackOptions) {
      const push = a.second ? ' · ↗2×1' : a.push ? ' · ↗'+a.displacement.length+'/'+a.push : '';
      const minimum = a.minimum > a.cost ? ' · min '+a.minimum : '';
      const label = '<b>'+a.name+'</b><small>'+a.cost+' ST'+minimum+
        '</small><small>'+a.damage+' DMG'+push+'</small>';
      const button = choice(attacks,label,a.key===battle.attackKey,()=>{
        if (battle.chooseAttack(a.key)) select('attack-'+a.key);
      });
      button.title = '1 AP · Needs '+a.minimum+' stamina after movement · Costs '+a.cost+
        (a.second ? ' · Push two zombies one tile each' : ' · Damage '+a.damage+' · Push '+a.displacement.length+' of '+a.push+' tiles');
    }
  }
  movement.hidden = !movement.childElementCount;
  attacks.hidden = !attacks.childElementCount;
  el('planner').hidden = movement.hidden && attacks.hidden && el('target-line').hidden;
}
