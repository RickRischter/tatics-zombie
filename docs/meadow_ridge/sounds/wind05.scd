// 05 | Cut the low rumble. Try changing 90 to 200 Hz.
// Ctrl+B to boot. Ctrl+Enter on the line below. Ctrl+. to stop.
{ HPF.ar(LPF.ar(PinkNoise.ar(0.18), 600), 90) ! 2 }.play;
