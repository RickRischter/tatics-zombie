// All artwork is drawn on a low resolution pixel grid.
export function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function box(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

export function oval(ctx, x, y, rx, ry, color) {
  for (let i = -ry; i <= ry; i++) {
    const half = Math.round(rx * Math.sqrt(1 - (i / ry) ** 2));
    box(ctx, x - half, y + i, half * 2 + 1, 1, color);
  }
}

export function sprite(ctx, x, y, rows, colors) {
  for (let v = 0; v < rows.length; v++) {
    const row = rows[v];
    for (let u = 0; u < row.length; u++) {
      const color = colors[row[u]];
      if (color) box(ctx, x + u, y + v, 1, 1, color);
    }
  }
}

