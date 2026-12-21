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

## Desktop development

With Electron installed, run `electron platforms/electron/main.cjs` from the project root.
The development host loads the shared local page with Node integration disabled.
Packaging, Steamworks and distribution are pending.

## Tests

Use Node.js 24 and run `node --test tests/*.mjs`.
