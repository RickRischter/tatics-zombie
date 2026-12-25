import { balance, capacity, maxActions } from './fatigue.js';
import { meadow, escape, missions } from './missions.js';
import { Battle, maxZombieCount } from './tactics.js';

export function canSave(battle) {
  if (!battle || battle.outcome || !battle.active.hp) return false;
  if (battle.active.enemy) return battle.mission === escape;
  return battle.actions === maxActions(battle.active);
}

export function createSave(battle, field) {
  if (!canSave(battle)) throw new Error('Save before spending an action.');
  const { zoomLevel, panX, panY } = field;
  return {
    saveVersion: 1,
    missionId: battle.mission.id,
    map: battle.mission.id,
    mapVersion: battle.mission.version,
    ...(battle.mission === escape && {
      wave: {
        turn: battle.waveTurn,
        arrivals: [...battle.arrivals],
        deferred: battle.deferred.map(({unit,actions}) => ({ index:battle.units.indexOf(unit), actions })),
        retryPass: battle.retryPass && { ...battle.retryPass },
        emerging: battle.emerging.length,
        phase: battle.active.enemy ? 'enemy' : 'planning',
        actions: battle.actions,
        lastTarget: battle.active.lastTarget?.name ?? null,
      },
    }),
    revealed: [...battle.revealed],
    ...(battle.mission.packId != null && {
      hasPack: battle.hasPack, hasBonusPack: battle.hasBonusPack,
    }),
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
  const mission = missions.find(m => m.id === (data?.missionId ?? meadow.id));
  if (!mission || data?.saveVersion !== 1 || (data.map != null && data.map !== mission.id) ||
      data.mapVersion !== mission.version) {
    throw new Error('Incompatible save or map version.');
  }
  const { tiles, survivors, ambush } = mission;
  const { units, turn, active, camera, revealed, wave } = data;
  if (!Array.isArray(revealed) || new Set(revealed).size !== revealed.length ||
      revealed.some(i => !Number.isInteger(i) || !ambush[i])) throw new Error('Invalid ambush data.');
  if (mission === escape && (!Array.isArray(wave?.arrivals) ||
      wave.arrivals.some(id => !mission.warnings.includes(id)) ||
      new Set(wave.arrivals).size !== wave.arrivals.length ||
      !Number.isInteger(wave.turn) || wave.turn < 0 || wave.turn > turn ||
      (mission.warnings.length && wave.turn === 0 && turn > 1) ||
      (wave.turn === 0 && wave.arrivals.length) ||
      !Number.isInteger(wave.emerging) || wave.emerging < 0 || wave.emerging > wave.arrivals.length ||
      (wave.emerging && wave.turn !== turn) ||
      units?.length !== survivors.length + mission.deployment.length + wave.arrivals.length)) {
    throw new Error('Invalid wave state.');
  }
  const extras = mission === escape ? wave.arrivals.length : revealed.reduce((n,i) => n + ambush[i].length, 0);
  if ((mission.packId != null && typeof data.hasPack !== 'boolean') ||
      (data.hasBonusPack !== undefined && typeof data.hasBonusPack !== 'boolean') ||
      !Array.isArray(units) || units.length - extras <= survivors.length ||
      units.length - extras > survivors.length + maxZombieCount || !Number.isSafeInteger(turn) || turn < 1 ||
      !Number.isInteger(camera?.zoomLevel) || camera.zoomLevel < 0 || camera.zoomLevel >= zoomCount ||
      !Number.isFinite(camera.panX) || !Number.isFinite(camera.panY)) {
    throw new Error('Invalid battle or camera data.');
  }

  // Rebuild the roster from current game rules, keeping its turn order and base stats.
  const battle = new Battle(units.length - survivors.length - extras, () => 0, mission);
  if (mission === escape) {
    battle.waveTurn = wave.turn;
    for (const id of wave.arrivals) battle.spawnAt(id);
    if (wave.emerging) battle.emerging = battle.units.slice(-wave.emerging);
  }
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
  battle.hasPack = data.hasPack ?? false;
  battle.hasBonusPack = data.hasBonusPack ?? false;
  battle.turn = turn;
  battle.active = battle.living.find(unit => unit.name === active);
  if (!battle.active || battle.outcome || (battle.active.enemy && mission !== escape)) {
    throw new Error('Expected a playable turn.');
  }
  battle.beginTurn();
  if (mission === escape) {
    const enemy = battle.active.enemy;
    // Saves from before retries have an empty queue.
    const { deferred = [], retryPass } = wave;
    const seen = new Set();
    if (!Array.isArray(deferred) || (!enemy && (deferred.length || retryPass))) {
      throw new Error('Invalid waiting list.');
    }
    for (const entry of deferred) {
      const unit = battle.units[entry?.index];
      if (!Number.isInteger(entry?.index) || !unit?.enemy || !unit.hp || seen.has(unit) ||
          (unit === battle.active && wave.actions) ||
          (!retryPass && entry.index > battle.units.indexOf(battle.active)) ||
          !Number.isInteger(entry.actions) || entry.actions < 1 || entry.actions > maxActions(unit)) {
        throw new Error('Invalid deferred zombie.');
      }
      seen.add(unit);
      battle.deferred.push({ unit, actions:entry.actions });
    }
    if (retryPass) {
      const { size, remaining } = retryPass;
      if (!Number.isInteger(size) || size < 1 || size >= battle.units.length ||
          !Number.isInteger(remaining) || remaining < 0 || remaining >= size ||
          remaining > deferred.length || deferred.length > size || wave.emerging || battle.warnings.length) {
        throw new Error('Invalid retry pass.');
      }
      battle.retryPass = { size, remaining };
    }
    if (wave.phase !== (enemy ? 'enemy' : 'planning') ||
        !Number.isInteger(wave.actions) || wave.actions < 0 || wave.actions > battle.actions ||
        (!enemy && (wave.actions !== battle.actions || wave.turn >= turn)) ||
        (wave.emerging && (battle.emerging[0] !== battle.active || wave.actions !== battle.actions)) ||
        (wave.lastTarget != null && (!enemy || wave.lastTarget !== battle.units[0].name))) {
      throw new Error('Invalid wave activation.');
    }
    battle.active.actions = wave.actions;
    if (wave.lastTarget) battle.active.lastTarget = battle.units[0];
    battle.updateRoutes();
  }
  return { battle, camera };
}
