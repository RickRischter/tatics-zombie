# Finn's Escape playtest

Run `node helpers-human/finn-escape.mjs` from the repository root to regenerate [turn-one.csv](turn-one.csv). Each row starts from an independent copy of the opening save and uses the actual combat engine, default Full Defense and automatic rest. Each split lists its longest action first. Permutations with the same cost and destination are grouped together. Staying at (1,4) counts as passing.

| First turn | Cases | Escape on turn 2 | Delayed | Trapped alive | Dead |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cheapest split per tile | 72 | 41 | 20 | 11 | 0 |
| Other affordable splits | 171 | 96 | 53 | 22 | 0 |

Coordinates start at (0,0) in the upper left. The board uses the original eight strings in the mission brief. The first eight walkers activate in row order. Twelve sites resolve in row order after them. Each site gets one chance to spawn. Occupied sites expire immediately. After the new walkers act, blocked walkers retry in order with their unspent actions. Retries stop when the waiting list empties or a full pass leaves its size unchanged.

- At (7,2), 3+3+2 costs 105. Finn ends with 95 ST and starts turn 2 with 140 ST and 100 HP. The four eastern steps are clear. Two Walk actions cost 30, one Run costs 90 and the cheapest split 2+1+1 costs 25. The exit does not require a sprint.
- At (11,4), 4+3+3 costs 180. Finn starts turn 2 surrounded on three sides with 50 HP and 45 ST. With 4+4+2 he has 30 HP and 45 ST. The east edge blocks the fourth direction.
- At (5,5), Finn occupies a warning site. Eleven new walkers act. The blocked site disappears permanently, even after Finn moves away.

In the CSV, `committed` is stamina after passing and before reactions. HP, stamina, adjacent enemies and free neighbors describe the position after the enemy phase. A blank `path` means no open route to the exit. `affordable` requires a legal move to the exit in the next turn and is verified by executing it. A trapped survivor has zero free neighbors. A delayed survivor has room to move but needs a later escape or another action such as combat.
