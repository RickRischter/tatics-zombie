// 04 | Low-pass filter. Try 250, 600 and 1500 Hz.
// Ctrl+B to boot. Ctrl+Enter on the line below. Ctrl+. to stop.
{ LPF.ar(PinkNoise.ar(0.18), 600) ! 2 }.play;
