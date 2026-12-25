# Meadow Ridge — the road back to camp

Finn, Raul and Lia are bringing supplies back to camp at dusk. Finn proposes a shortcut through the woods. Raul prefers the road. Lia wants the open sightlines of the pasture. The camera follows the yellow pack, the bend and the extraction zone before returning to the party. Tap dialogue to advance or press Escape to skip the sequence. Loading a save skips the opening.

## Mission rules

- Stop on the yellow pack at (25, 23) and choose Pick Up, press Enter or tap the pack again. Picking up a pack costs one action and no stamina. Walking across a pack leaves it in place. Supplies belong to the party even if the collector dies.
- The optional blue pack near the bend at (54, 22) uses the same rules. Recovery earns a star on the objective display and appears in the summary.
- Bring all living survivors to the four green tiles at the top of the road. Losing everyone ends the mission. Killing walkers is optional.
- One round includes every living survivor followed by every living walker. Idle walkers skip their animation. The counter advances when control returns to the first living survivor.
- Nine walkers start on the map by default. The briefing changes this starting count. The three hidden groups are independent of that setting.
- Read the nine A markers from left to right in groups of three. Crossing within three tiles of the second marker queues that trio, including on an intermediate step or the edge of the radius. Leaving the area keeps the trigger. Undoing a move restores the triggers that were pending before it.
- When that survivor ends their personal turn or spends their last AP, the queued walkers appear once and advance up to two tiles toward the survivor’s final position. An occupied marker uses the nearest free tile. The survivor calls out one of four random lines before control passes to the next unit. Tap the dialogue or press Enter to shorten the pause. The walkers keep their regular turn and gain no extra attack.
- Each walker pursues the nearest survivor within an eight-tile radius. Each step must reduce the Manhattan distance to the nearest detected survivor. If no free neighbor gets it closer, it keeps its remaining actions for a retry after the other walkers act. Each pass retries the waiting walkers in order. The phase ends when the waiting list empties or its size stops decreasing. The ambush rush applies the same rule to the survivor who triggered it. Obstacles block movement but allow detection.
- The arrow keys explore the entire map. Select an enemy to preview Move + Attack if a legal approach is available. Enter confirms an available action. Escape clears the cursor. A cycles adjacent targets.

## Fatigue and combat prototype

Edit [balance.json](../../src/core/balance.json) and reload the page to test new numbers. The calculations live in [fatigue.js](../../src/core/fatigue.js). The [balance tests](../../tests/fatigue.test.mjs) include the complete four-round encounter from the prototype guide.

- All three survivors have 100 HP, 200 base stamina and three actions (AP). Green is current stamina (ST). The dark section is recoverable. Yellow and red reduce the green cap. Raul starts with 10 red fatigue. Finn and Lia start with none.
- The team starts at zero yellow. At each round change, every living survivor gains one yellow point until the cap reaches zero. Red stays fixed. A survivor recovers up to 45 ST at the start of their own turn, after incoming attacks.
- Choose a tile and tap an AP option or press 1, 2 or 3. The default split uses the least stamina. Step, Walk, Fast Walk and Run cover one to four tiles for 5, 15, 45 and 90 ST. Repeat a number key to cycle splits with that action count. Only affordable choices appear. Each numbered ghost marks the end of one action on the route. The flashing section of the stamina bar includes the cost of the selected attack, if any. Undo refunds only the latest uninterrupted move.
- Select a walker, then tap an attack or cycle available choices with Q and E. A combined order reserves one AP for the strike. Check the minimum against stamina **after** movement. Precise needs 75 but spends 50. Normal is the default when available. Tap the same attack or movement option twice to execute the full order. Changing the movement budget keeps the chosen attack if it is still possible. Push previews show legal distance over requested distance. Both shoves deal zero damage and appear only when they can move the target. Shove moves one walker one tile. Strong Shove moves one walker up to two tiles or two consecutive walkers one tile each if the space behind them is clear.
- Rest (R) previews the actual gain and costs one action on confirmation. Zero, one or more nearby melee threats allow up to 15, 5 or 0 ST respectively. Rest is hidden when it would restore nothing. End Turn automatically spends all unused actions on rest and shows the total gain. Recovery uses the final position before any pending ambush and respects the green cap.
- Sweat drops above each survivor show their stamina at the end of their turn, after automatic rest. The three inclusive limits in `survivor.sweatThresholds` in [balance.json](../../src/core/balance.json) are 45, 30 and 15 ST. Each limit met adds a drop. Reactions leave the indicator unchanged until that survivor's next turn. Saves keep the reading. Older saves show no drops until the next reading.
- Defense (D) sets a free preference for the active survivor. Full Defense is the initial plan. An unaffordable preference falls back down the configured list from Counterattack through Full Defense and Partial Defense to No Defense. This order and the blocked shove rule are provisional. Reactions spend reserve stamina and no actions.
- Walkers get two actions. Each step costs one. All living units block walkers. When every melee position is occupied, walkers close in on the nearest reachable space. Two consecutive hits by the same walker on the same survivor deal 15 then 25 HP before defense. A lethal counter ends the attacker's turn immediately. The two ambush steps are still a bonus.
- Save before spending AP. Each survivor's stamina, yellow and red fatigue and defense preference persist. Loading does not grant recovery. Earlier version 3 saves receive the starting reserves and zero yellow fatigue.

## Terrain and tuning

The road cuts into a hillside. [Reference 01](ref01.jpg) shows hard-packed earth, grass and posts. [02](ref02.jpg) shows the slope down to pasture. [03](ref03.jpg) shows red clay and open crowns. Tall grass tops a four-level bank. Downhill, gaps in the wire fence and the tree line offer alternate routes. Elevation currently affects neither movement nor melee. Later, try letting walkers fall from the bank when lured to its edge.

Edit [meadow-ridge.js](../../src/core/meadow-ridge.js). X runs from 0 to 63 and Y from 0 to 31. Tile IDs are `y * 64 + x`. Each character of `layout` corresponds to one pixel of the v3 sketch. The game reads this grid directly. The PNG and PDF are design references.

| Setting | Purpose |
| --- | --- |
| layout | H survivors, Z walkers, A ambushes, R road, E extraction, # obstacle, ^ impassable slope, . grass |
| terrain | Road shoulders, height variations, fences, trees, rocks and termite mounds |
| party, walker | Scenario roster and starting positions. Shared stats come from balance.json |
| detectionRadius, ambushRadius | Pursuit and ambush trigger distances in tiles |
| ambushSteps, ambushSpeech | Bonus movement allowance, reaction lines and display duration in seconds |
| pack, bonusPack, bend | Backpack locations and camera waypoint |
| intro | Dialogue and camera tour. Each stop lists a point, travel time and hold time in seconds |
| pace | Turn delay, animation speed, enemy pauses and starting zoom |

Keep opening paths clear. Save edits and reload with Ctrl+Shift+R while bypassing the service worker. Start fresh to see new starting positions. Map version 3 saves preserve positions, HP, round, active survivor, camera, pack flags and the order of revealed ambushes. Movement costs, damage and detection use current rules. Reducing maximum HP below saved HP or blocking an occupied tile can invalidate saves. Older map versions remain exportable.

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

The early fuel scenario involved a stranded car, a fuel run, a return to the vehicle, an optional backpack, reinforcements every four rounds and keeping both survivors alive. The current mission centers on delivering supplies and recovering the yellow pack.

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
- Set biteChance to 1 for bites only or 0 for swats only. Finn and Raul use the axe animation. Lia uses the knife. These choices affect presentation only.
- speed multiplies the strike animation rate. lunge and recoil are fractions of the projected distance between units. swingPx controls the swing or draw distance. jawPx sets the maximum jaw opening. The tactical camera can add preparation and recovery time.
- volume sets impact gain, pitchHz sets the initial pitch, noise controls the texture and decaySeconds controls the sound length. All four sounds are synthesized at contact.
