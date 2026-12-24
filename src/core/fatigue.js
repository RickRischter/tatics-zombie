import balance from './balance.json' with { type: 'json' };
export { balance };
const { survivor, zombie, defenses, fallback } = balance;

export const capacity = unit => Math.max(0, survivor.capacity - unit.yellow - unit.red);
export const maxActions = unit => unit.enemy ? zombie.actions : survivor.actions;

export function sweatDrops(endStamina) {
  if (endStamina == null) return 0;
  return survivor.sweatThresholds.filter(limit => endStamina <= limit).length;
}

export function freshReserve(name) {
  const red = survivor.initialRed[name] ?? 0;
  return { red, yellow: 0, stamina: survivor.capacity - red, defense: survivor.defaultDefense };
}

export function addDailyFatigue(unit) {
  unit.yellow = Math.min(survivor.capacity - unit.red, unit.yellow + survivor.yellowPerRound);
  unit.stamina = Math.min(unit.stamina, capacity(unit));
}

export function recover(unit) {
  unit.stamina = Math.min(capacity(unit), unit.stamina + survivor.recovery);
}

export function restGain(unit, adjacent, actions = 1) {
  const rates = survivor.rest;
  return Math.min(capacity(unit)-unit.stamina, actions * rates[Math.min(adjacent,rates.length-1)]);
}

export const moveCost = steps => survivor.movement[steps-1]?.cost ?? Infinity;

// Enumerate each partition once, longest segment first. Different splits
// can use the same AP and still have different costs and ghost positions.
export function movementOptions(distance, stamina, actions) {
  const options = [];
  function split(left, limit, segments, cost) {
    if (left === 0 && segments.length) {
      options.push({
        key: segments.join('+'), count: segments.length, segments, cost,
        available: cost <= stamina,
      });
      return;
    }
    if (left > limit * (actions-segments.length)) return;
    for (let steps=Math.min(left,limit); steps>0; steps--) {
      split(left-steps, steps, [...segments,steps], cost+moveCost(steps));
    }
  }
  split(distance, survivor.movement.length, [], 0);
  return options.sort((a,b) => a.cost-b.cost || a.count-b.count);
}

export function canPay(attack, stamina) {
  return stamina >= attack.minimum && stamina >= attack.cost;
}

export function reaction(unit, followUp) {
  const index = Number(followUp);
  for (const key of fallback.slice(fallback.indexOf(unit.defense))) {
    const rule = defenses[key], cost = rule.cost[index];
    if (unit.stamina < Math.max(rule.minimum ?? 0,cost)) continue;
    return { key, name: rule.name, cost, loss: (rule.loss ?? zombie.damage)[index], counter: rule.counter ?? 0 };
  }
}
