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

## Tactical camera

Edit [camera.json](../../src/rendering/camera.json) while playing on localhost. The scene checks for a new preset once a second and keeps the last valid set if a save is incomplete. A shot already in progress keeps its timing. Test changes on the next action.

| Setting | Effect |
| --- | --- |
| `followSpeed` | Exponential tracking rate per second, 0.1–100. Increase it for less lag. |
| `deadZoneWidth`, `deadZoneHeight` | Fractions of the playable width and height, 0–1. A route entirely inside this central rectangle leaves the camera still. Set both to zero to follow every walk. |
| `turnTransition` | Seconds for a smooth glide to a new survivor or keyboard selection, 0–5. |
| `verticalOffset` | Camera offset in game pixels, −64 to 64. Positive values put the feet below the center of the play area. |
| `attackMidpoint` | Center the shot between the attacker and victim. When false, frame the attacker. |
| `attackZoom` | Temporary magnification, 1–3. Only levels 3/4 and 4/4 use it. At 1 the scale stays fixed everywhere. |
| `attackTransition` | Seconds to move into the shot and to ease back out, 0–3 each way. |
| `attackHold` | Seconds to keep the framing at impact, 0–3. Long transitions and holds extend the presentation of a strike. |
| `enemyFollow` | Show enemy attacks. When false, the camera stays put throughout enemy turns. |

Clicking a tile or a zombie keeps it under the pointer until confirmation. Manual panning or zooming interrupts automatic tracking. An unconfirmed attack never changes magnification. A confirmed attack uses the midpoint at all four levels, then restores the player's zoom. Enemy walking alone leaves the camera still. Consecutive attacks on the same survivor reuse the first framing, then the camera returns to the active survivor.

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

## Termites and combat animation

Edit [animations.json](../../src/rendering/animations.json) on localhost. The running mission checks for changes once per second. Attack settings apply to the next confirmed strike. Editing termite settings regenerates the colonies.

- Each mound rolls a count in the inclusive count range. Each insect independently samples restSeconds and walkSeconds. Stops are [x, y] pairs from the upper left of the 40 × 40 mound sprite. Leave at least one spare stop. pixelSize sets the short side in pixels. The long side is twice that size. Each termite keeps its randomly assigned horizontal or vertical orientation for life.
- Set biteChance to 1 for bites only or 0 for swats only. Finn uses axe and Ivy uses knife. These choices affect presentation only.
- speed multiplies the strike animation rate. lunge and recoil are fractions of the projected distance between units. swingPx controls the swing or draw distance. jawPx sets the maximum jaw opening. The tactical camera can add preparation and recovery time.
- volume sets impact gain, pitchHz sets the initial pitch, noise controls the texture and decaySeconds controls the sound length. All four sounds are synthesized at contact.
