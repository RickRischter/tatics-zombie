// 09 | One slow gust changes both brightness and volume.
// Boot first. Select the entire block including the parentheses.
(
{
    var gust = LFNoise2.kr(0.16).range(0, 1).clip(0, 1);
    var body = LPF.ar(PinkNoise.ar(0.2 ! 2), 280 + (gust * 950));
    body * (0.25 + (gust * 0.75))
}.play;
)
