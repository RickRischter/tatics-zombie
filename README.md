# Tatics Zombie

[Play on GitHub Pages](https://rickrischter.github.io/tatics-zombie/)

Both targets share index.html, style.css, game.js and the modules in src/.
bootstrap.js selects the browser adapter over HTTP(S) and the desktop adapter for Electron's local page.

| Path | Responsibility |
| --- | --- |
| src/core | Combat rules and board state |
| src/art | Pixel primitives, characters and scenery |
| src/rendering | Camera, terrain, animations and backgrounds |
| src/audio | One synthesized impact cue, with folders reserved for samples and music |
| platforms/pwa | Browser lifecycle and mobile orientation |
| platforms/electron | Desktop host and renderer adapter |
| docs/zombie_tactics_design.txt | Design notes and future work |

## Browser and PWA

Run `python3 -m http.server 8000` in the project root and open http://localhost:8000/.
Keep sw.js at the root for full application scope. Update its asset list and cache version whenever browser modules change.

## Meadow Ridge

See [mission notes and tuning guide](docs/meadow_ridge/design.md) and [scenario settings](src/core/meadow-ridge.js). Start a new mission for the opening sequence. Press Escape to skip it. Walk over the backpack and bring all living survivors to the marked road exits. The 32 × 16 map uses map version 2. Older 16 × 16 saves can still be exported from Saved Games.

## Saved games

Open ☰ on the title screen or in battle. Save at the start of a survivor’s turn, before moving or attacking. Loading restores the turn and camera. Facing, selections and action progress reset. Unit stats come from the current game rules.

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
