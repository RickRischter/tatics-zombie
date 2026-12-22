import { Battle, survivors, maxZombieCount, tiles } from './tactics.js';

export function canSave(battle) {
  return Boolean(battle && !battle.outcome && !battle.active.enemy && !battle.moved && !battle.attacked);
}

export function createSave(battle, field) {
  if (!canSave(battle)) throw new Error('Save before moving or attacking.');
  const { zoomLevel, panX, panY } = field;
  return {
    saveVersion: 1,
    map: 'meadow-ridge',
    mapVersion: 2,
    hasPack: battle.hasPack,
    hasBonusPack: battle.hasBonusPack,
    turn: battle.turn,
    active: battle.active.name,
    units: battle.units.map(({ name, position, hp }) => ({ name, position, hp })),
    camera: { zoomLevel, panX, panY },
  };
}

export function restoreSave(data, zoomCount) {
  if (data?.saveVersion !== 1 || data.map !== 'meadow-ridge' || data.mapVersion !== 2) {
    throw new Error('Incompatible save or map version.');
  }
  const { units, turn, active, camera } = data;
  if (typeof data.hasPack !== 'boolean' ||
      (data.hasBonusPack !== undefined && typeof data.hasBonusPack !== 'boolean') ||
      !Array.isArray(units) || units.length <= survivors.length ||
      units.length > survivors.length + maxZombieCount || !Number.isSafeInteger(turn) || turn < 1 ||
      !Number.isInteger(camera?.zoomLevel) || camera.zoomLevel < 0 || camera.zoomLevel >= zoomCount ||
      !Number.isFinite(camera.panX) || !Number.isFinite(camera.panY)) {
    throw new Error('Invalid battle or camera data.');
  }

  // Rebuild the roster from current game rules, keeping its turn order and base stats.
  const battle = new Battle(units.length - survivors.length, () => 0);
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
  }
  battle.hasPack = data.hasPack;
  battle.hasBonusPack = data.hasBonusPack ?? false;
  battle.turn = turn;
  battle.active = battle.living.find(unit => unit.name === active);
  if (!battle.active || !canSave(battle)) throw new Error('Expected a playable turn.');
  battle.beginTurn();
  return { battle, camera };
}
