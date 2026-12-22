// 07 | Moving cutoff. Change 0.15 to 0.5 for faster gusts.
// Ctrl+B to boot. Ctrl+Enter on the line below. Ctrl+. to stop.
{ LPF.ar(PinkNoise.ar(0.18), LFNoise2.kr(0.15).range(300, 1600)) ! 2 }.play;
