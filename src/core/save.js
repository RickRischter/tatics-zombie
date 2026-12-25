import { balance, capacity, maxActions } from './fatigue.js';
import { meadow, missions } from './missions.js';
import { Battle, maxZombieCount } from './tactics.js';

export function canSave(battle) {
  if (!battle || battle.outcome || !battle.active.hp) return false;
  if (battle.mission.waveMission) return true;
  return !battle.active.enemy && battle.actions === maxActions(battle.active);
}

export function createSave(battle, field) {
  if (!canSave(battle)) throw new Error('Cannot save at this point in the battle.');
  const { zoomLevel, panX, panY } = field;
  return {
    saveVersion: 1,
    missionId: battle.mission.id,
    map: battle.mission.id,
    mapVersion: battle.mission.version,
    ...(battle.mission.waveMission && {
      wave: {
        turn: battle.waveTurn,
        ...(battle.mission.triggerId && {
          triggerId:battle.mission.triggerId, state:battle.waveState,
          eligibleTurn:battle.eligibleTurn, breathCue:battle.breathCue, cues:[...battle.cues],
        }),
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
    ...(battle.mission.traps && {
      pendingTraps:[...battle.pendingTraps], arrivals:[...battle.arrivals],
    }),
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
  const { tiles, survivors, traps } = mission;
  const { units, turn, active, camera, revealed } = data;
  let { wave } = data;
  // Earlier Raul saves recorded the three arrivals one tile inside the markers.
  // Only translate the spawn history. Unit positions come from the saved roster.
  if (mission.triggerId && wave?.turn && Array.isArray(wave.arrivals) &&
      wave.arrivals.some(id=>!mission.warnings.includes(id))) {
    const oldSites = [22,52,78];
    if (wave.arrivals.every(id=>oldSites.includes(id))) {
      wave = {...wave, arrivals:wave.arrivals.map(id=>mission.warnings[oldSites.indexOf(id)])};
    }
  }
  const oldRidge = traps && data.pendingTraps === undefined;
  const pending = data.pendingTraps ?? [];
  if (!Array.isArray(revealed) || !Array.isArray(pending)) throw new Error('Invalid trap data.');
  const groups = [...revealed,...pending];
  if (new Set(groups).size !== groups.length ||
      groups.some(key=>oldRidge ? !Number.isInteger(key) || key<0 || key>2 :
        !traps || typeof key !== 'string' || !Object.hasOwn(traps,key))) throw new Error('Invalid trap data.');
  if (traps && !oldRidge && (!Array.isArray(data.arrivals) ||
      data.arrivals.some(id=>!Number.isInteger(id) || !tiles[id] || tiles[id].object))) {
    throw new Error('Invalid horde arrivals.');
  }
  if (mission.waveMission && (!Array.isArray(wave?.arrivals) ||
      wave.arrivals.some(id => !mission.warnings.includes(id)) ||
      new Set(wave.arrivals).size !== wave.arrivals.length ||
      !Number.isInteger(wave.turn) || wave.turn < 0 || wave.turn > turn ||
      (mission.warnings.length && !mission.triggerId && wave.turn === 0 && turn > 1) ||
      (wave.turn === 0 && wave.arrivals.length) ||
      !Number.isInteger(wave.emerging) || wave.emerging < 0 || wave.emerging > wave.arrivals.length ||
      (wave.emerging && wave.turn !== turn) ||
      units?.length !== survivors.length + mission.deployment.length + wave.arrivals.length)) {
    throw new Error('Invalid wave state.');
  }
  const extras = mission.waveMission ? wave.arrivals.length : oldRidge ? revealed.length*3 : data.arrivals.length;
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
  if (mission.waveMission) {
    battle.waveTurn = wave.turn;
    if (mission.triggerId) {
      const due = wave.eligibleTurn;
      const legacy = mission.triggerId === 'hall_1' && wave.triggerId === 'hall_3';
      if ((!legacy && wave.triggerId !== mission.triggerId) || typeof wave.breathCue !== 'boolean' ||
          !Array.isArray(wave.cues) || wave.cues.some(text=>typeof text !== 'string') ||
          (due == null ? wave.turn !== 0 : !Number.isInteger(due) || due < 2 || due > turn+1 ||
            (wave.turn ? wave.turn !== due : due < turn))) throw new Error('Invalid hallway event.');
      battle.eligibleTurn = due;
      battle.breathCue = wave.breathCue;
      battle.cues = [...wave.cues];
      if (wave.state !== battle.waveState) throw new Error('Invalid hallway warning.');
      // Old saves can have already lost the first walker before the room was alerted.
      if (legacy && due === null && units[1]?.hp < battle.units[1].maxHp) {
        battle.eligibleTurn = turn + 1;
      }
    }
    for (const id of wave.arrivals) battle.spawnAt(id);
    if (wave.emerging) battle.emerging = battle.units.slice(-wave.emerging);
  }
  if (traps) {
    if (oldRidge) {
      // Keep legacy trios in the roster and avoid replaying past milestones.
      if (turn >= mission.rearTurn) battle.revealed.push('rear');
      if (data.hasPack) battle.revealed.push('pack');
      for (const unit of units.slice(battle.units.length)) battle.spawnAt(unit.position);
    } else {
      battle.revealed = [...revealed];
      battle.pendingTraps = [...pending];
      for (const id of data.arrivals) battle.spawnAt(id);
    }
  }
  const occupied = new Set();
  for (const [i, unit] of battle.units.entries()) {
    const { name, position, hp } = units[i] ?? {};
    const number = i - survivors.length + 1;
    const legacyName = number > 26 && name === 'Zombie ' + number;
    if ((!legacyName && name !== unit.name) || !Number.isInteger(position) || !tiles[position] || tiles[position].object ||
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
  if (!battle.active || battle.outcome || (battle.active.enemy && !mission.waveMission)) {
    throw new Error('Expected a playable turn.');
  }
  battle.beginTurn();
  if (mission.waveMission) {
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
          remaining > deferred.length || deferred.length > size || wave.emerging || (battle.warnings.length && battle.eligibleTurn <= turn)) {
        throw new Error('Invalid retry pass.');
      }
      battle.retryPass = { size, remaining };
    }
    if (wave.phase !== (enemy ? 'enemy' : 'planning') ||
        !Number.isInteger(wave.actions) || wave.actions < 0 || wave.actions > battle.actions ||
        (!enemy && wave.turn >= turn) ||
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
