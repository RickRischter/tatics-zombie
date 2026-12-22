// 08 | Independent stereo noise with a shared volume curve.
// Ctrl+B to boot. Ctrl+Enter on the line below. Ctrl+. to stop.
{ PinkNoise.ar(0.15 ! 2) * LFNoise2.kr(0.2).range(0.2, 1) }.play;
