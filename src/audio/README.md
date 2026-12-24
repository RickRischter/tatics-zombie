# Live audio tuning

Run the project on localhost and keep the mission visible beside the editor. After a code or service worker update, reload once. The mission starts audio automatically when permitted. Click inside the game if the browser blocks autoplay. Saving a JSON preset should then change the running scene without a reload, rebuild or new audio node.

## Meadow Ridge wind

- [wind.json](environment/wind/wind.json) controls the sound. Copy values between this file and [wind.scd](../../docs/meadow_ridge/sounds/wind.scd) manually. Stop the SuperCollider preview before comparing.
- [motion.json](environment/wind/motion.json) controls how the scene responds. Edit one value at a time and save. Set responseSeconds to zero when testing the limits.
- [wind.js](../core/wind.js) exposes wind.dbFS, wind.speed and wind.motion to other systems. In the browser console, run `const { wind } = await import('./src/core/wind.js')` and then inspect `wind.speed` or `wind.dbFS`.

The worklet measures both output channels after gain and peak limiting, before mixing in hits or other sounds. Every roughly 50 ms it reports 10 × log10 of the mean squared samples in dBFS. Silence is negative infinity. System volume and speaker loudness are outside this measurement.

The target speed is clamp((dbFS − calmDb) / (fullWindDb − calmDb), 0, 1). This is a relative speed. The responseSeconds time constant softens rapid changes. At zero seconds the response is immediate. Keep fullWindDb above calmDb.

| Setting | Effect |
| --- | --- |
| treeBendPx, sparseTreeBendPx, grassBendPx | Maximum rightward tip displacement in game pixels, 0–64. Each pose uses speed × displacement rounded to pixels. |
| particleCount | Total leaves and dust motes, 0–100. |
| particleThreshold | Minimum speed fraction, 0–1. Below or at this level all particles disappear. |
| particleStartPxPerSec | Base travel speed just above the threshold. |
| particleSlope | Additional pixels per second per unit of wind speed above the threshold. |

For a quiet check, set volume to 0 in wind.json. Trees and grass should straighten and particles should vanish. Restore volume and try a low fullWindDb such as −35 with calmDb at −36 to see strong gusts. Restore the intended range afterwards.

## Adding future layers

1. Keep a layer's synth, playback code and small JSON presets together. Share the audio context and isolate each meter before mixing. Keep synth controls independent of visual calibration.
2. Follow [the wind loader](environment/wind/wind.js). On localhost read settings every second while active, bypass the HTTP cache and retain the last valid values during incomplete writes. Validate each preset independently. Smooth changes and reuse the existing voice.
3. Stop polling when the scene closes or becomes hidden. Reset shared readings. On deployed builds read once at activation.
4. Register new modules and presets in [sw.js](../../sw.js), bump its cache version and allow local no-store preset requests through to the network with offline fallback.
5. Test live changes, silence, reactivation and offline loading. Run `node --test tests/*.mjs` before shipping.

## Footsteps and particle fades

[steps.json](footsteps/steps.json) reloads every second on localhost. Changes affect the next step. Each tile contact selects one of three takes with different pitch, weight and duration, then generates new noise. Humans and zombies have separate volume, heel pitch and shoe drag. Each surface sets heel strength (thump), noise level (texture), noise cutoff (brightnessHz) and contact duration in seconds. Tall grass adds a second rustle.

Use particleFadeSeconds in [motion.json](environment/wind/motion.json) for both fade directions. A threshold reversal continues from the current opacity. Keep particles moving until the fade finishes.

## Local zombie voices

The center of the camera is the listener. Panning follows horizontal screen position. Gain falls linearly to silence at radiusPx in game pixels, including while the speaker walks or the camera moves. Wind remains global.

Tune [moans.json](zombies/moans.json) on localhost. Volume and radius apply to existing voices. The interval range controls the next random delay between calls. Each zombie gets one of four call shapes plus a pitch in Hz, roughness, duration multiplier and vowel resonance multiplier. Each pair gives the minimum and maximum. Change those ranges before starting or loading a mission to hear a new cast. No voice data is serialized.

Butterflies spawn independently of debris and wind strength. In [motion.json](environment/wind/motion.json), butterflyCount limits the swarm. butterflyLifeSeconds and butterflySpawnSeconds set the minimum and maximum lifetime and spawn interval for new butterflies. They share particleFadeSeconds with drifting debris. butterflyWindPxPerSec controls the initial push from a gust. Butterflies compensate for sustained wind and stay on screen until their lifetime expires.

## Interface effects

The two original Sound effects in [ui](ui/) have their silent padding trimmed. Board selections and arrow navigation play cursor.wav. Buttons and committed actions play confirm.wav. Both use the shared audio context and decode once on demand.

Edit [ui.json](ui/ui.json) to set each gain between 0 and 1. On localhost the next interaction checks for edits, at most once per second. The following interaction uses the new mix. No background polling runs while the interface is idle.
