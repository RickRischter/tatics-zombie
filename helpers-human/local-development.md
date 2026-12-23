# Local development and live tuning

## Start the game on Ubuntu

Open a terminal with Ctrl + Alt + T. Paste both lines and press Enter.

```bash
cd "/home/rick/projects/tatics zombie"
python3 -m http.server 8000 --bind 127.0.0.1
```

Keep the terminal open. Visit [http://localhost:8000/](http://localhost:8000/) and start or load Meadow Ridge. Using the same address and port each time keeps your local saves and auto-load preference available. The GitHub Pages site has separate storage.

To stop the server, press **Ctrl + C** in its terminal. To restart it there, press the up arrow and Enter. If you see “Address already in use”, try opening the link first. If the game loads, reuse that server. If a different app owns port 8000, use 8001 in both the command and the URL.

## Tune the wind

1. Keep the mission visible beside your editor. Click inside the game if audio is blocked.
2. Open [wind.json](../src/audio/environment/wind/wind.json) and change `volume`, for example from `0.5` to `0.35`.
3. Press **Ctrl + S**. The local game checks for edits about once a second. Allow a few seconds for smoothing and the initial wind fade. You can leave the server and mission running.
4. Adjust `strength` for gust intensity, `rate` for the pace of change and `brightness` for the frequency of the airy layer. The measured wind level also affects vegetation and particles.

## All live JSON presets

Paths start at the project root. Use decimal points and double quotes. Avoid comments and trailing commas. A failed live edit leaves the last valid settings in place.

| File | What to change | When to check |
| --- | --- | --- |
| [src/audio/environment/wind/wind.json](../src/audio/environment/wind/wind.json) | Wind volume, strength, rate and brightness | During the mission |
| [src/audio/environment/wind/motion.json](../src/audio/environment/wind/motion.json) | Wind thresholds, tree and grass bending, leaves, dust, butterflies and fades | During gusts or when new butterflies appear |
| [src/art/objects/tall-grass.json](../src/art/objects/tall-grass.json) | Dryness, patch size, height, density and seed heads | Look at the hillside |
| [src/audio/footsteps/steps.json](../src/audio/footsteps/steps.json) | Human and zombie footsteps on each surface | On the next steps |
| [src/audio/zombies/moans.json](../src/audio/zombies/moans.json) | Volume, radius, intervals and voice ranges | Start or load a mission to reroll individual voices |
| [src/rendering/animations.json](../src/rendering/animations.json) | Termites, bite chance, attack motion and impact sounds | Termite edits reset colonies. Strike edits apply to the next attack |
| [src/rendering/camera.json](../src/rendering/camera.json) | Follow speed, dead zone, transitions and attack zoom | On the next action. Attack zoom only applies at 3/4 and 4/4 |

## Changes that need a reload

[meadow-ridge.js](../src/core/meadow-ridge.js) contains the map, unit stats, starting positions, detection radius, initial zoom and turn timing. Save JavaScript, HTML or CSS edits and press **Ctrl + Shift + R** in the browser. Start a fresh mission for new starting positions. Disable auto-load first if it keeps restoring an old scenario.

If you still see old files in Chrome, open **F12 → Application → Service Workers**, check **Bypass for network**, leave DevTools open and reload. For a quick server check, open [the wind preset directly](http://localhost:8000/src/audio/environment/wind/wind.json) and verify the saved values.
