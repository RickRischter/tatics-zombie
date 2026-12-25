// Resolve combat on an independent copy, then replay historical snapshots.
// Static mission geometry is shared; all mutable battle data is copied.
export function snapshotBattle(battle) {
  const { mission, tiles, tileAt, playback, ...state } = battle;
  return structuredClone(state);
}

// Keep presented unit identities stable for sprite and audio caches.
export function applySnapshot(battle, snapshot) {
  const state = structuredClone(snapshot);
  const old = new Map(battle.units.map(unit => [unit.name, unit]));
  const mapped = new Map(state.units.map(unit => [unit, old.get(unit.name) ?? {}]));
  const unitRef = unit => unit == null ? unit : mapped.get(unit);
  for (const unit of state.units) {
    const target = unitRef(unit);
    for (const key of Object.keys(target)) if (!(key in unit)) delete target[key];
    Object.assign(target, unit);
    if ('lastTarget' in unit) target.lastTarget = unitRef(unit.lastTarget);
  }
  state.units = state.units.map(unitRef);
  state.active = unitRef(state.active);
  state.plannedEnemy = unitRef(state.plannedEnemy);
  state.emerging = state.emerging.map(unitRef);
  state.deferred = state.deferred.map(entry => ({...entry, unit:unitRef(entry.unit)}));
  Object.assign(battle,state);
  return battle;
}

export function remotePath(tiles, path, survivors, radius = 8) {
  return path.every(id => survivors.every(unit => {
    const a = tiles[id], b = tiles[unit.position];
    return (a.x-b.x)**2 + (a.y-b.y)**2 > radius**2;
  }));
}

// Never reorder events across an intervening incompatible path or a combat cue.
// Consecutive steps by the same remote walker can be joined before batching.
export function batchEvents(events) {
  const result = [];
  let moves = [], used = new Set();
  const flush = () => {
    if (moves.length) result.push({kind:'walk', remote:true, moves, after:moves.at(-1).after});
    moves = []; used = new Set();
  };
  for (const event of events) {
    if (event.kind !== 'move' || !event.remote) {
      flush();
      result.push(event.kind === 'move' ? {kind:'walk', remote:false, moves:[event], after:event.after} : event);
      continue;
    }
    const previous = moves.at(-1);
    if (previous?.actor === event.actor && previous.steps.at(-1) === event.steps[0] &&
        event.steps.slice(1).every(id => !used.has(id))) {
      previous.steps.push(...event.steps.slice(1));
      previous.after = event.after;
      event.steps.forEach(id => used.add(id));
      continue;
    }
    if (moves.some(move => move.actor === event.actor) || event.steps.some(id => used.has(id))) flush();
    moves.push({...event, steps:[...event.steps]});
    event.steps.forEach(id => used.add(id));
  }
  flush();
  return result;
}

export function resolveEnemyPhase(battle) {
  const sim = Object.create(Object.getPrototypeOf(battle));
  Object.assign(sim,{mission:battle.mission, tiles:battle.tiles, tileAt:battle.tileAt, units:[]});
  applySnapshot(sim,snapshotBattle(battle));
  const events = [];
  while (sim.active.enemy && !sim.outcome) {
    if (sim.cues.length) {
      events.push({kind:'cue', before:snapshotBattle(sim)});
      sim.cues = [];
    }
    if (sim.emerging.length) {
      events.push({kind:'wave', before:snapshotBattle(sim)});
      sim.emerging = [];
    }
    if (sim.actionsComplete) {
      sim.endTurn();
      continue;
    }
    const target = sim.targets[0];
    if (target) {
      sim.select(target.position);
      const before = snapshotBattle(sim);
      const actor = sim.active.name;
      const hit = sim.strike();
      if (!hit) throw new Error('Invalid enemy attack');
      events.push({kind:'attack', actor, before, after:snapshotBattle(sim),
        hit:{...hit,target:hit.target.name}});
      continue;
    }
    const actor = sim.active.name;
    const steps = sim.pursue();
    if (steps) {
      events.push({kind:'move', actor, steps, remote:remotePath(sim.tiles,steps,sim.living.filter(u=>!u.enemy)),
        after:snapshotBattle(sim)});
    } else sim.endTurn();
  }
  return {events:batchEvents(events), final:snapshotBattle(sim)};
}
