export function drawMinimap(canvas, battle) {
  const {width:size, rows, tiles} = battle.mission;
  const ctx = canvas.getContext('2d');
  const cell = 16;
  canvas.width = size * cell;
  canvas.height = rows * cell;
  for (const tile of tiles) {
    const x = tile.x * cell, y = tile.y * cell;
    ctx.fillStyle = (tile.x + tile.y) % 2 ? '#393253' : '#494264';
    if (tile.object === 'ridge') ctx.fillStyle = '#242137';
    if (tile.dirt) ctx.fillStyle = tile.exit ? '#7ac85e' : '#97613f';
    ctx.fillRect(x, y, cell, cell);
    if (tile.object && tile.object !== 'ridge') {
      ctx.fillStyle = '#ada8c2';
      ctx.fillRect(x + 3, y + 3, 10, 10);
    }
  }
  ctx.fillStyle = '#fff1c9';
  for (const id of battle.warnings) {
    const tile = tiles[id];
    ctx.fillRect(tile.x*cell+4, tile.y*cell+5, 8, 6);
  }
  for (const unit of battle.living) {
    const tile = tiles[unit.position];
    const x = tile.x * cell, y = tile.y * cell;
    if (unit.enemy) {
      ctx.fillStyle = '#ff8779';
      ctx.beginPath();
      ctx.arc(x + 8, y + 8, 6, 0, 2 * Math.PI);
      ctx.fill();
    } else {
      // A single pawn silhouette for all survivors.
      ctx.fillStyle = '#c1f765';
      ctx.fillRect(x + 5, y + 1, 6, 6);
      ctx.fillRect(x + 6, y + 7, 4, 3);
      ctx.fillRect(x + 4, y + 10, 8, 2);
      ctx.fillRect(x + 2, y + 12, 12, 3);
    }
  }
}
