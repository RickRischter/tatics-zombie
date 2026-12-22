// 06 | Air through a band-pass filter. Compare widths 0.2 and 0.9.
// Ctrl+B to boot. Ctrl+Enter on the line below. Ctrl+. to stop.
{ BPF.ar(WhiteNoise.ar(0.15), 1200, 0.6) ! 2 }.play;
