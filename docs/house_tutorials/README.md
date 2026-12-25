# House tutorials

Both tutorials start and restart at zoom 4/4. Loading a save restores its camera.
Edit the layouts, dialogue, warning sites and focus points in [missions.js](../../src/core/missions.js).
The painted cement tiles, shutters, pottery and pantry shelves are drawn in [house.js](../../src/art/objects/house.js).
Coordinates start at (0,0) in the upper left.

## Raul's Last Stand

The seven original rows contain 50 floor cells. Each question mark sets both the cloud and spawn position. The current sites are (8,0), (11,3) and (8,6). All sites resolve together once. Occupied tiles lose their spawn permanently, as in Finn's Escape.

A committed hit, successful displacement or counter against hall_1 starts the warning. The wave follows one full additional player turn. Passive fatigue, reaction costs and attack settings come from the shared balance file. Shove deals zero damage. A push still counts, including pushing hall_1 as the second walker.

At D (7,3) and T (8,3) the isolated wave makes zero attacks on arrival. With clear approaches all three walkers finish adjacent to T.

Run `node helpers-human/raul.mjs` to regenerate [the action log](raul.csv). A pass row records the reserve before passing and the rest gain in the action column. These are individual deterministic examples, not win rates.

| Policy | Exit turn | HP | ST |
| --- | ---: | ---: | ---: |
| Advance whenever possible, use Normal or Weak | 12 | 25 | 40 |
| Prefer Precise and wait below 120 ST before moving | 7 | 100 | 92 |
| Advance up to D until clear | 7 | 100 | 60 |

The previous sprint route now encounters the room wave after turn 2 if Raul hits the first walker on turn 1.

## Lia's Room

Only this opening starts at 50 ST. Strong Shove costs 30 ST and moves the blocker from (3,5) to (5,5). Choose a single Walk to (4,5), then Step north to (4,4). Selecting (4,4) directly also offers the 2+1 route. The exit at (5,3) is two more steps away. Weak leaves the aisle blocked and Shove leaves the corner occupied. The rear clouds resolve after the initial walkers act if Lia stays. Later turns use ordinary recovery.
