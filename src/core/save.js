import { balance, capacity, maxActions } from './fatigue.js';
import { ambush } from './meadow-ridge.js';
import { Battle, survivors, maxZombieCount, tiles } from './tactics.js';

export function canSave(battle) {
  return Boolean(battle && !battle.outcome && !battle.active.enemy && battle.actions === maxActions(battle.active));
}

export function createSave(battle, field) {
  if (!canSave(battle)) throw new Error('Save before spending an action.');
  const { zoomLevel, panX, panY } = field;
  return {
    saveVersion: 1,
    map: 'meadow-ridge',
    mapVersion: 3,
    revealed: [...battle.revealed],
    hasPack: battle.hasPack,
    hasBonusPack: battle.hasBonusPack,
    turn: battle.turn,
    active: battle.active.name,
    units: battle.units.map(({ name, position, hp, enemy, stamina, yellow, red, defense, endStamina }) => ({
      name, position, hp, ...(!enemy && { stamina, yellow, red, defense }),
      ...(endStamina != null && { endStamina }),
    })),
    camera: { zoomLevel, panX, panY },
  };
}

export function restoreSave(data, zoomCount) {
  if (data?.saveVersion !== 1 || data.map !== 'meadow-ridge' || data.mapVersion !== 3) {
    throw new Error('Incompatible save or map version.');
  }
  const { units, turn, active, camera, revealed } = data;
  if (!Array.isArray(revealed) || new Set(revealed).size !== revealed.length ||
      revealed.some(i => !Number.isInteger(i) || !ambush[i])) throw new Error('Invalid ambush data.');
  const extras = revealed.reduce((n,i) => n + ambush[i].length, 0);
  if (typeof data.hasPack !== 'boolean' ||
      (data.hasBonusPack !== undefined && typeof data.hasBonusPack !== 'boolean') ||
      !Array.isArray(units) || units.length - extras <= survivors.length ||
      units.length - extras > survivors.length + maxZombieCount || !Number.isSafeInteger(turn) || turn < 1 ||
      !Number.isInteger(camera?.zoomLevel) || camera.zoomLevel < 0 || camera.zoomLevel >= zoomCount ||
      !Number.isFinite(camera.panX) || !Number.isFinite(camera.panY)) {
    throw new Error('Invalid battle or camera data.');
  }

  // Rebuild the roster from current game rules, keeping its turn order and base stats.
  const battle = new Battle(units.length - survivors.length - extras, () => 0);
  for (const index of revealed) battle.reveal(index);
  const occupied = new Set();
  for (const [i, unit] of battle.units.entries()) {
    const { name, position, hp } = units[i] ?? {};
    if (name !== unit.name || !Number.isInteger(position) || !tiles[position] || tiles[position].object ||
        !Number.isInteger(hp) || hp < 0 || hp > unit.maxHp || (hp && occupied.has(position))) {
      throw new Error('Invalid unit data.');
    }
    if (hp) occupied.add(position);
    unit.position = position;
    unit.hp = hp;
    unit.actions = 0;
    // Earlier v3 saves have no reserve. Start those survivors at their fresh cap.
    if (!unit.enemy && ['stamina','yellow','red','defense'].some(k => k in units[i])) {
      const { stamina, yellow, red, defense } = units[i];
      if (![stamina,yellow,red].every(n=>Number.isSafeInteger(n) && n>=0) ||
          yellow+red > balance.survivor.capacity || stamina > capacity({yellow,red}) ||
          !balance.fallback.includes(defense)) throw new Error('Invalid stamina or defensive plan.');
      Object.assign(unit,{ stamina,yellow,red,defense });
      const { endStamina } = units[i];
      if (endStamina != null) {
        // The previous turn can predate the latest increase in yellow fatigue.
        if (!Number.isSafeInteger(endStamina) || endStamina < 0 || endStamina > balance.survivor.capacity-red) {
          throw new Error('Invalid end-of-turn stamina.');
        }
        unit.endStamina = endStamina;
      }
    }
  }
  battle.hasPack = data.hasPack;
  battle.hasBonusPack = data.hasBonusPack ?? false;
  battle.turn = turn;
  battle.active = battle.living.find(unit => unit.name === active);
  if (!battle.active || battle.active.enemy || battle.outcome) throw new Error('Expected a playable turn.');
  battle.beginTurn();
  return { battle, camera };
}
