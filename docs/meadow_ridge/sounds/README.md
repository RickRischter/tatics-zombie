# Wind exercises for SuperCollider 3.13

Open the files with `./helpers-human/open-wind.sh` from the project root. Start with low speaker volume. Boot with Ctrl+B and wait for “SuperCollider 3 server ready.” Stop sound with Ctrl+period between exercises to avoid stacking synths.

| File | What to run with Ctrl+Enter | Listen for |
| --- | --- | --- |
| wind01.scd | Line 3 | Reference tone |
| wind02.scd | Line 3 | White noise |
| wind03.scd | Line 3 | Pink noise |
| wind04.scd | Line 3 | Low-pass cutoff |
| wind05.scd | Line 3 | Reduced bass rumble |
| wind06.scd | Line 3 | Band-pass air texture |
| wind07.scd | Line 3 | Changing brightness |
| wind08.scd | Line 3 | Stereo width and changing volume |
| wind09.scd | Entire parenthesized block | Shared gust curve |
| wind10.scd | Block first, then individual control lines | Two layers with live controls |
| wind.scd | Block first, then individual control lines | Full hillside wind |

The braces in the first eight examples are the anonymous function that .play needs. Select the complete expression including .play and its semicolon. In later files, local variables exist only inside their function. Include both parentheses on their own lines when selecting the setup block. Never run the whole file when it also contains control examples. If a step fails, record the filename, selection and first ERROR message from the Post window.

## Compare the wind in Meadow Ridge

1. Run the setup block in `wind.scd`. Edit and run the line with all four controls to hear a new mix. Stop the preview with `Ndef(\wind).stop(2);` before listening to the game.
2. Open the game on localhost, start the mission and keep the game visible next to your editor. If the browser blocks autoplay after an automatic load, click inside the game to enable audio.
3. Copy the values to [wind.json](../../../src/audio/environment/wind/wind.json) and save. The game checks once per second on localhost and smooths the changes. An incomplete edit leaves the previous mix playing. The two files are independent.

| Control | Range | Listen for |
| --- | --- | --- |
| volume | 0–1 | Overall wind level. Set to 0 to mute wind alone. |
| strength | 0–1 | Stronger gusts bring out the airy layer. |
| rate | 0.02–1 Hz | At 0.12 the slow curve gets a new random point about every eight seconds. |
| brightness | 300–5000 Hz | Higher values shift the airy layer toward a hiss. |

Both versions shape pink and white noise with the same controls. Random gusts, noise generators and peak limiting differ. Compare over at least 30 seconds. The game runs independently of SuperCollider and needs a browser with AudioWorklet support on localhost or HTTPS.
