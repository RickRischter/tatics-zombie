# Meadow Ridge — the road back to camp

Finn and Ivy are carrying supplies at dusk. They walk two short stretches, spot an upright hiking pack and face an ambush from the bank and the pasture. Tap dialogue to advance or use Skip or Escape to start the first turn. Loading a save bypasses the opening.

## Mission rules

- Cross or stop on the orange backpack tile. Undoing the move restores the pack. Supplies belong to the party even if the collector dies.
- The optional blue pack with a red bedroll lies beyond the fence at (15, 12). Recovery earns a star on the objective display and appears in the summary.
- Bring every living survivor to the green exits at the same time. Losing both ends the mission. Killing zombies is optional.
- Two flankers arrive after the second walk. Six zombies wait ahead. Lower counts trim the end of the roster. Extra zombies spawn on random free tiles.
- At the start of its turn a zombie picks the closest living survivor within eight tiles, including the edge of the Euclidean disk. It takes the shortest available path to a melee position. Without a target it stays still. Obstacles block movement but allow detection.
- Dusk sets the mood. There is no countdown or reinforcement wave. Results show survivors, kills, damage taken, unit turns and both packs.

## Terrain and tuning

The road cuts into a hillside. [Reference 01](ref01.jpg) shows hard-packed earth, grass and posts. [02](ref02.jpg) shows the slope down to pasture. [03](ref03.jpg) shows red clay and open crowns. Tall grass tops a four-level bank. Downhill, gaps in the wire fence and the tree line offer alternate routes. Elevation currently affects neither movement nor melee. Later, try letting walkers fall from the bank when lured to its edge.

Edit [meadow-ridge.js](../../src/core/meadow-ridge.js). X runs from 0 to 31 toward camp. Y runs from 0 to 15 downhill. Save files encode a tile as `y * 32 + x`.

| Setting | Purpose |
| --- | --- |
| party, walker | Survivor starts, health, damage and movement |
| detectionRadius | Detection range |
| ambush, ahead | Flank entrances and roadside enemies |
| pack, bonusPack, exitX | Backpacks and exit column |
| elevations, road, obstacles | Row heights, road bounds, trees, rocks, termite mounds and posts |
| intro | First stop, timing and dialogue. Speaker 0 is Finn and 1 is Ivy |
| pace | Turn delay, animation speed, enemy pauses and starting zoom |

Keep opening paths clear. Save edits and reload with Ctrl+Shift+R while bypassing the service worker. Start fresh to see new starting positions. Saves preserve positions, HP, turn, camera and pack flags. Speed, damage and detection use current rules. Reducing maximum HP below saved HP or blocking an occupied tile can invalidate saves. Map version 2 uses 32 columns. Older 16-column saves remain exportable. The helper PDF shows the original terrain.

## Ideas to revisit

Would players replay a 10–15 minute mission to try another strategy? Watch when they split up, distract enemies, fight, take cover among trees or change plans to protect each other.

The early fuel scenario involved a stranded car, a fuel run, a return to the vehicle, an optional backpack, reinforcements every four rounds and keeping both survivors alive. The current mission centers on delivering supplies and recovering the orange pack.

| Priority | Idea | Impact | Effort |
| --- | --- | --- | --- |
| 1 | Mission objectives | Very high | Medium |
| 2 | Object interaction | Very high | Medium |
| 3 | New threats during travel | Very high | Low–medium |
| 4 | Visual and narrative identity | High | Low |
| 5 | Music, wind, birds, insects and distant walkers | Very high | Medium |
| 6 | Distinct weapons and gear | Very high | Medium |
| 7 | Recognizable rural settings | Very high | High |
| 8 | Fatigue and energy | High | High |
| 9 | Mission progression | Very high | High |

Consider Finn with an axe, movement 4, damage 30 and 120 HP. Try Ivy with a machete, movement 5, damage 20 and 80 HP. A gun with two rounds could save Ivy while attracting six more walkers. Explore swaying foliage, startled crows, objective markers, a supply tally and campaign continuation. See [listening notes](listening.md).

The initial plan paired a Meadow Ridge sandbox with [The Rural Crossroads](../the_rural_crossroads/mission.txt) as a short campaign sample. Use the ridge to evaluate arrival, choices, conflict and resolution. Then test two survivors, required and optional objectives, scarce resources, rising pressure, alternative routes and a clear ending at the crossroads.

Evaluate replay value before investing in detailed fatigue physiology, the campaign map, complex inventory, an AI director, camp management or skill trees. Revisit campaign save restrictions later.
