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

export const moveCost = d => survivor.moveFactor * d * (d + 1) / 2;

// Balanced partitions minimize a convex step cost.
export function movementOptions(distance, stamina, actions) {
  const options = [];
  for (let count = 1; count <= Math.min(actions,distance); count++) {
    if (distance > survivor.maxSteps * count) continue;
    const q = Math.floor(distance/count), r = distance%count;
    const segments = Array(count-r).fill(q).concat(Array(r).fill(q+1));
    const cost = segments.reduce((sum,d) => sum + moveCost(d),0);
    options.push({ count, segments, cost, available: cost <= stamina });
  }
  return options;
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
