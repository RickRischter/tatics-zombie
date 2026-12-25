# Tatics Zombie

[Play on GitHub Pages](https://rickrischter.github.io/tatics-zombie/)

Both targets share index.html, style.css, game.js and the modules in src/.
bootstrap.js selects the browser adapter over HTTP(S) and the desktop adapter for Electron's local page.

| Path | Responsibility |
| --- | --- |
| src/core | Combat rules and board state |
| src/art | Pixel primitives, characters and scenery |
| src/rendering | Camera, terrain, animations and backgrounds |
| src/audio | Wind, footsteps, walker voices, combat and interface effects |
| platforms/pwa | Browser lifecycle and mobile orientation |
| platforms/electron | Desktop host and renderer adapter |
| docs/zombie_tactics_design.txt | Design notes and future work |

## Browser and PWA

Run `python3 -m http.server 8000` in the project root and open http://localhost:8000/.
Keep sw.js at the root for full application scope. Update its asset list and cache version whenever browser modules change.

## Tutorial progression

Start with any tutorial. After a victory, Next follows Finn → Raul → Lia → Finn and skips tutorials already won in this browser. After all three victories, Next opens the Meadow Ridge briefing. Progress is stored separately from saved games.

## Finn's Escape

Use the title arrows or left and right keys to switch missions, then press Play. Finn starts alone with 200 ST. Reach the green exit and watch the flashing clouds. Each open site spawns a walker after the original pursuers act. An occupied site loses its spawn permanently when the wave resolves. Use Restart Mission in Options to retry.

See the [first-turn playtest](docs/finns_escape/README.md) and [mission data](src/core/missions.js).

## Meadow Ridge

See [mission notes and tuning guide](docs/meadow_ridge/design.md), [scenario settings](src/core/meadow-ridge.js) and [the three editable horde maps](src/core/meadow-traps.js). Start a new mission for the opening sequence. Press Escape to skip it. Stand on the yellow pack, use Pick Up and bring all living survivors to the four green exits. The 64 × 32 board uses map version 3. Earlier saves remain exportable but require the original map to play.

Survivors have three actions per turn. Choose a movement budget with 1–3, cycle attacks with Q/E, preview Rest with R and set a defensive plan with D. See [fatigue and combat](docs/meadow_ridge/design.md#fatigue-and-combat-prototype) and [balance settings](src/core/balance.json).

## Saved games

Open ☰ on the title screen or in battle. In Finn's Escape, Raul's Last Stand and Lia's Room, quick and named saves work mid-turn, including during enemy turns. In Meadow Ridge, save at the start of a survivor’s turn before spending actions. Loading restores the turn, camera, stamina, fatigue and defensive plans. Tutorial saves also preserve the wave, active unit and remaining actions. Unit stats come from the current game rules.

- **Quick Save** (F6) and **Quick Load** (F9) use one independent slot. Shift+F6 exports it. Shift+F9 plays a JSON file directly without changing any slots.
- **Saved Games** → **New Save** stores a named scenario. Select an entry to inspect its board, load, rename, export, overwrite or delete it. Green pawns are survivors, red circles are zombies and grey squares are obstacles. Overwrite and Delete require confirmation.
- **Import** adds a new copy with its own ID. Select Load to play it. Export important scenarios before clearing site data.
- **Auto-load on startup** starts off. Choose Quick Save or a named save to resume on reload. Renaming keeps that choice. Deleting the selected save turns auto-load off.

Each named save is a separate JSON record in localStorage, newest changes first. The browser storage quota limits capacity. Saves and preferences belong to the same browser and origin, including the port.

## Desktop development

With Electron installed, run `electron platforms/electron/main.cjs` from the project root.
The development host loads the shared local page with Node integration disabled.
Packaging, Steamworks and distribution are pending.

## Tests

Use Node.js 24 and run `node --test tests/*.mjs`.
