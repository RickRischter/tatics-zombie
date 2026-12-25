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

export function remotePath(tiles, path, survivors, radius = 4) {
  return path.every(id => survivors.every(unit => {
    const a = tiles[id], b = tiles[unit.position];
    return (a.x-b.x)**2 + (a.y-b.y)**2 > radius**2;
  }));
}

// Greedily pack each consecutive remote-only window. A skipped movement
// stays pending; later independent movements may fill the current batch.
// A later movement cannot overtake an earlier pending path that it touches
// (or another movement by the same walker). Combat/cues are hard barriers.
export function batchEvents(events) {
  const result = [];
  let window = [];
  function flush() {
    let pending = window;
    window = [];
    while (pending.length) {
      const moves = [], deferred = [];
      const usedTiles = new Set(), usedActors = new Set();
      const waitingTiles = new Set(), waitingActors = new Set();
      for (const move of pending) {
        const conflicts = usedActors.has(move.actor) || waitingActors.has(move.actor) ||
          move.steps.some(id => usedTiles.has(id) || waitingTiles.has(id));
        if (conflicts) {
          deferred.push(move);
          waitingActors.add(move.actor);
          move.steps.forEach(id=>waitingTiles.add(id));
        } else {
          moves.push(move);
          usedActors.add(move.actor);
          move.steps.forEach(id=>usedTiles.add(id));
        }
      }
      result.push({kind:'walk',remote:true,moves,after:moves.at(-1).after});
      pending = deferred;
    }
  }
  for (const event of events) {
    if (event.kind !== 'move' || !event.remote) {
      flush();
      result.push(event.kind === 'move' ? {kind:'walk',moves:[event],after:event.after,remote:false} : event);
      continue;
    }
    const previous = window.at(-1);
    if (previous?.actor === event.actor && previous.steps.at(-1) === event.steps[0] &&
        event.steps.slice(1).every(id=>!previous.steps.includes(id))) {
      previous.steps.push(...event.steps.slice(1));
      previous.after = event.after;
    } else window.push({...event,steps:[...event.steps]});
  }
  flush();
  return result;
}

// Snapshot positions in the presentation order, not the simulation order.
// A group may include C while B is still pending; using C's raw snapshot
// would prematurely teleport B. All non-movement events are barriers so
// HP/spawns and other non-movement state still follow the original timeline.
// The selected last actor's metadata is used for the HUD, and the final
// authoritative snapshot is always restored at the phase boundary.
export function preparePlayback(events, initial) {
  let presented = initial;
  return events.map(event=>{
    if (event.kind !== 'walk') {
      presented = event.after ?? event.before;
      return event;
    }
    const after = structuredClone(event.after);
    const poses = new Map(presented.units.map(unit=>[unit.name,unit]));
    const moved = new Map(event.moves.map(move=>[
      move.actor,move.after.units.find(unit=>unit.name===move.actor),
    ]));
    for (const unit of after.units) {
      const pose = moved.get(unit.name) ?? poses.get(unit.name);
      if (pose) {
        unit.position = pose.position;
        unit.facing = pose.facing;
      }
    }
    presented = after;
    return {...event,after};
  });
}

export function resolveEnemyPhase(battle) {
  const sim = Object.create(Object.getPrototypeOf(battle));
  Object.assign(sim,{mission:battle.mission, tiles:battle.tiles, tileAt:battle.tileAt, units:[]});
  const initial = snapshotBattle(battle);
  applySnapshot(sim,initial);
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
  return {events:preparePlayback(batchEvents(events),initial), final:snapshotBattle(sim)};
}
