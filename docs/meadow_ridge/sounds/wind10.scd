// 10 | Two layers and live controls. Run the entire block first.
(
Ndef(\ridgeWind, { |strength = 0.4, rate = 0.15|
    var gust = LFNoise2.kr(rate).range(0.2, 1).clip(0, 1);
    var pressure = strength.lag(1).clip(0, 1) * gust;
    var body = LPF.ar(PinkNoise.ar(0.3 ! 2), 320 + (pressure * 800));
    var air = BPF.ar(WhiteNoise.ar(0.2 ! 2), 800 + (pressure * 1400), 0.65);
    (body + (air * pressure)) * pressure
}).play;
)

// Run these lines individually after starting the block.
Ndef(\ridgeWind).set(\strength, 0.8);
Ndef(\ridgeWind).set(\rate, 0.4);
Ndef(\ridgeWind).stop(2);
