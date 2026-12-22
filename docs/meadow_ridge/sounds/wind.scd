// Meadow Ridge | Hillside wind
// Boot with Ctrl+B. Select the entire region from ( to ) and press Ctrl+Enter.
(
Ndef(\wind).fadeTime = 2;
Ndef(\wind, { |volume, strength, rate, brightness|
    var gust, energy, base, air, cutoff;
    gust = LFNoise2.kr(rate.clip(0.02, 1).lag(1)).range(0, 1).clip(0, 1);
    energy = (strength.clip(0, 1).lag(2) * (0.35 + gust)
        + LFNoise2.kr(0.8).range(-0.04, 0.04)).clip(0, 1);
    cutoff = brightness.clip(300, 5000).lag(1) * (0.45 + energy);
    base = LPF.ar(HPF.ar(PinkNoise.ar(1 ! 2), 85), 300 + (energy * 450));
    air = BPF.ar(WhiteNoise.ar(1 ! 2), cutoff, 0.85);
    Limiter.ar((base + (air * energy)) * (0.2 + energy)
        * volume.clip(0, 1).lag(0.5), 0.7);
});
// Copy the four values you like into src/audio/environment/wind/wind.json.
// Re-evaluate this line to reset all controls after experimenting.
Ndef(\wind).set(\volume, 0.5, \strength, 0.60, \rate, 0.12, \brightness, 1200);
Ndef(\wind).play;
)

// After starting the region, run ONE complete line at a time.
Ndef(\wind).set(\strength, 0.25, \rate, 0.09, \brightness, 1100);
Ndef(\wind).set(\strength, 0.65, \rate, 0.22, \brightness, 1900);
Ndef(\wind).set(\volume, 0.35);
Ndef(\wind).set(\strength, 0.45);
Ndef(\wind).set(\rate, 0.14);
Ndef(\wind).set(\brightness, 1400);
Ndef(\wind).stop(2);
Ndef(\wind).play;
