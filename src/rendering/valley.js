import { box, oval, randomSequence } from '../art/index.js';

// Paint the distant valley once per resize, at a smaller pixel scale than the units.
export function drawValley(canvas) {
  const ctx = canvas.getContext('2d');
  const height = canvas.height = Math.round(Math.max(240, Math.min(430, canvas.clientHeight / 2)));
  const width = canvas.width = Math.round(height * canvas.clientWidth / canvas.clientHeight);
  const random = randomSequence(312);
  const rect = (...args) => box(ctx, ...args);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  ['#322960','#805285','#da838a','#ffbd81','#f7ac7c','#a35d7e','#463b69','#262549','#16132d']
    .forEach((color,i) => sky.addColorStop(i / 8, color));
  rect(0, 0, width, height, sky);
  for (let i = 0; i < width / 7; i++) {
    rect(random() * width, random() * height * .22, 1, 1, '#ffdcc5a0');
  }
  const sunX = Math.round(width * (width > height ? .177 : .23));
  const sunY = Math.round(height * .292);
  const radius = Math.round(height * .061);
  for (let i = 4; i > 0; i--) oval(ctx, sunX, sunY, radius + i * 4, radius + i * 4, '#ffd48315');
  oval(ctx, sunX, sunY, radius, radius, '#ffe296');
  for (let i = 0; i < width / 14; i++) {
    const x = Math.floor(random() * width), y = Math.floor(height * (.10 + random() * .27));
    const length = Math.floor(12 + random() * 56);
    for (let j = 0; j < 4; j++) {
      const trim = Math.floor(random() * length * .35);
      rect(x - length / 2 + trim, y - j * 2, length - 2 * trim, 2, '#ffbd932f');
    }
    rect(x - length / 2, y + 2, length, 1, '#ffdb9e70');
  }
  function pine(x, y, h, color) {
    const half = h * .24;
    rect(x - 1, y - h, 2, h, color);
    for (let i = 0; i < h * .89; i += 2) {
      const r = Math.floor(half * (i / h + .13 * Math.sin(i * .55) + random() * .1));
      rect(x - r, y - h + i, 2 * r + 1, 2, color);
    }
  }
  const layers = ['#be7082','#995d80','#714e77','#4b426b','#353461','#252349','#191930'];
  layers.forEach((color, i) => {
    for (let x = 0; x < width; x += 2) {
      const edge = Math.abs(x / width - .5) * 2;
      const ridge = Math.sin(x / 32 + i * 6.8) * .031 + Math.sin(x / 12 + i * 3.2) * .012;
      const y = height * (.47 + .087 * i + ridge - edge * (.09 + i * .011));
      rect(x, y, 2, height, color);
      if (i < 2) rect(x, y - random() * 3, 2, 5, color);
      else if (random() < .48 - .04 * i) pine(x, y + 3, Math.floor((.3 + random()) * i * i * 1.4), color);
    }
  });
  const shade = ctx.createLinearGradient(0, height * .6, 0, height);
  shade.addColorStop(0, '#17143100');
  shade.addColorStop(1, '#14122c');
  rect(0, 0, width, height, shade);
}
