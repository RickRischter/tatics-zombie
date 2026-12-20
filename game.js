import { opening } from './opening.js';
import { Battle, tiles, tileAt } from './tactics.js';
import { Field } from './field.js';
import { survivor, zombieSprite } from './art.js';

const byId = id => document.getElementById(id);
const title = byId('title'), game = byId('game');
const canvas = byId('field'), primary = byId('primary'), secondary = byId('secondary');
const intro = opening(byId('cemetery'));
const field = new Field(canvas, byId('sky'));

const icons = {
  play: 'M3 1h2v1h2v1h2v2h2v1h2v2h-2v1H9v2H7v1H5v1H3z',
  back: 'M6 1h2v3H6v2h7v3H6v2h2v3H6v-2H4v-2H2V8H0V7h2V5h2V3h2z',
  next: 'M0 2h3v2h2v2h2v2H5v2H3v2H0V9h2V8h2V6H2V5H0z M7 2h3v2h2v2h2v2h-2v2h-2v2H7V9h2V8h2V6H9V5H7z',
  sun: 'M6 0h2v2H6z M6 12h2v2H6z M0 6h2v2H0z M12 6h2v2h-2z M2 2h2v2H2z M10 2h2v2h-2z M2 10h2v2H2z M10 10h2v2h-2z M5 3h4v1h1v1h1v4h-1v1H9v1H5v-1H4V9H3V5h1V4h1z',
  heart: 'M2 1h4v2h2V1h4v2h2v4h-2v2h-2v2H8v2H6v-2H4V9H2V7H0V3h2z',
  boot: 'M2 1h6v5h2v2h3v3H2z M1 12h12v2H1z',
  undo: 'M5 1H3v2H1v2H0v1h1v2h2v2h2V7h5v1h1v3H8v2h4v-1h1v-1h1V7h-1V5h-2V4H5z',
  cancel: 'M2 1h2v2h2v2h2V3h2V1h2v1h1v2h-2v2H9v2h2v2h2v2h-1v1h-2v-2H8V9H6v2H4v2H2v-1H1v-2h2V8h2V6H3V4H1V2h1z',
  plus: 'M0 0h5v2H2v3H0z M9 0h5v5h-2V2H9z M0 9h2v3h3v2H0z M12 9h2v5H9v-2h3z M6 4h2v2h2v2H8v2H6V8H4V6h2z',
  minus: 'M3 0h2v5H0V3h3z M9 0h2v3h3v2H9z M0 9h5v5H3v-3H0z M9 9h5v2h-3v3H9z M4 6h6v2H4z',
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 14 14" fill="currentColor" shape-rendering="crispEdges"><path d="' + icons[name] + '"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
function drawPortrait(canvas, unit) {
  const portrait = canvas.getContext('2d');
  const ivy = unit === battle.units[1];
  portrait.fillStyle = ivy ? '#7862a2' : '#54819a';
  portrait.fillRect(0, 0, 29, 29);
  portrait.fillStyle = ivy ? '#45316a' : '#315372';
  for (let i = 0; i < 29; i++) portrait.fillRect(0, 28 - i, i, 1);
  if (unit.enemy) return zombieSprite(portrait, 14, 38, 1, 0, 0, true);
  survivor(portrait, 14, 38, 1, false, 0, 0, ivy);
}

function showOrder() {
  const order = byId('order');
  order.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const unit = battle.upcoming(i);
    const entry = document.createElement('div');
    entry.className = 'panel';
    const label = i === 0 ? 'Now' : i === 1 ? 'Next' : 'T' + (battle.turn + i);
    entry.innerHTML = '<canvas width="29" height="29"></canvas><div><small>' + label + '</small>' + unit.name.replace('Zombie ', '') + '</div>';
    drawPortrait(entry.firstChild, unit);
    order.append(entry);
  }
  drawPortrait(byId('portrait'), battle.active);
  byId('name').textContent = battle.active.name;
  byId('speed').textContent = battle.active.speed;
  byId('hp').textContent = battle.active.hp ?? '–';
}

let battle = null, walk = null, press = null, hintTimer, previousTime;
let updateReady = false;

function refresh() {
  clearTimeout(hintTimer);
  byId('turn').textContent = 'Turn ' + String(battle.turn).padStart(2, '0');

  primary.disabled = !!walk || battle.active.enemy;
  secondary.hidden = battle.active.enemy || !!walk || (!battle.moved && !battle.path);
  secondary.title = battle.moved ? 'Undo move' : 'Cancel selection';
  secondary.setAttribute('aria-label', secondary.title);
  secondary.innerHTML = '<i>' + icon(battle.moved ? 'undo' : 'cancel') + '</i>';
  let hint;
  if (battle.active.enemy) {
    primary.textContent = 'Enemy';
    hint = battle.active.name + (walk ? ' is moving' : ' holds position');
  } else if (walk) {
    primary.textContent = 'Moving';
    hint = 'On the move…';
  } else if (battle.path) {
    primary.innerHTML = '<i>' + icon('boot') + '</i>Move';
    const length = battle.path.length;
    hint = length + (length === 1 ? ' step' : ' steps') + ' / ' + battle.active.speed + '   ·   Height ' + tiles[battle.target].height;
  } else {
    primary.innerHTML = 'End Turn<i>' + icon('next') + '</i>';
    hint = battle.moved ? 'Move complete. End your turn.' : 'Choose a blue tile';
  }
  byId('hint').textContent = hint;
}

function notice(text) {
  clearTimeout(hintTimer);
  byId('hint').textContent = text;
  hintTimer = setTimeout(refresh, 1600);
}

function zoomLabel() {
  const zoom = byId('zoom');
  zoom.title = field.zoomed ? 'Zoom out' : 'Zoom in';
  zoom.setAttribute('aria-label', zoom.title);
  zoom.innerHTML = '<i>' + icon(field.zoomed ? 'minus' : 'plus') + '</i>';
}

function startGame() {
  title.hidden = true;
  game.hidden = false;
  battle = new Battle();
  showOrder();
  field.zoomed = false;
  field.resize(battle);
  zoomLabel();
  refresh();
  canvas.focus({ preventScroll: true });
}

function returnToTitle() {
  if (updateReady) return location.reload();
  clearTimeout(hintTimer);
  battle = walk = press = null;
  game.hidden = true;
  title.hidden = false;
  intro.reset();
}

let enemyDelay = 0;
function advance() {
  battle.endTurn();
  field.hover = null;
  showOrder();
  field.centerOn(battle.position);
  if (battle.active.enemy) {
    const steps = battle.pursue();
    walk = steps ? { steps, progress: 0 } : null;
    enemyDelay = steps ? .14 : .36;
  }
}

function confirm() {
  if (!battle || walk || battle.active.enemy) return;
  field.hover = null;
  if (battle.path) {
    walk = { steps: battle.move(), progress: 0 };
  } else {
    advance();
  }
  refresh();
  canvas.focus({ preventScroll: true });
}

function cancel() {
  if (!battle || walk || battle.active.enemy) return;
  if (battle.moved) {
    battle.undo();
    field.centerOn(battle.position);
  } else battle.select(null);
  field.hover = null;
  refresh();
  canvas.focus({ preventScroll: true });
}

function choose(id) {
  if (walk || battle.active.enemy) return;
  if (id === null || id === battle.position) {
    battle.select(null);
    refresh();
  } else if (battle.moved) notice('End your turn to move again');
  else if (battle.units.some(unit => unit.position === id)) notice(battle.units.find(unit => unit.position === id).name);
  else if (tiles[id].object) notice('This tile is blocked');
  else if (!battle.routes.has(id)) notice('Out of range');
  else if (id === battle.target) confirm();
  else {
    battle.select(id);
    refresh();
  }
}

byId('play').onclick = startGame;
byId('back').onclick = returnToTitle;
byId('zoom').onclick = () => {
  field.zoomed = !field.zoomed;
  field.reframe(battle);
  zoomLabel();
  if (field.zoomed) notice('Drag to pan the map');
  else refresh();
  canvas.focus({ preventScroll: true });
};
primary.onclick = confirm;
secondary.onclick = cancel;

canvas.onpointerdown = event => {
  if (walk || !event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  press = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: field.panX, panY: field.panY };
};
canvas.onpointermove = event => {
  if (walk || !event.isPrimary) return;
  if (press && press.id === event.pointerId) {
    const dx = event.clientX - press.x, dy = event.clientY - press.y;
    if (Math.hypot(dx, dy) > 8) press.dragged = true;
    if (press.dragged && field.zoomed) {
      field.hover = null;
      field.pan(press.panX + dx * canvas.width / canvas.clientWidth,
        press.panY + dy * canvas.height / canvas.clientHeight);
    }
  } else if (event.pointerType === 'mouse') {
    field.hover = field.hit(event.clientX, event.clientY);
  }
};
canvas.onpointerup = event => {
  if (!press || press.id !== event.pointerId) return;
  if (!press.dragged) choose(field.hit(event.clientX, event.clientY));
  press = null;
};
canvas.onpointercancel = () => { press = null; };
canvas.onpointerleave = () => { field.hover = null; };

document.addEventListener('keydown', event => {
  if (event.target.tagName === 'BUTTON' && ['Enter',' '].includes(event.key)) return;
  if (!battle) {
    if (event.key === 'Enter' && !event.repeat) startGame();
    return;
  }
  if (walk || battle.active.enemy) return;
  const directions = { ArrowLeft: [-1,0], ArrowUp: [0,-1], ArrowDown: [0,1], ArrowRight: [1,0] };
  if (event.key === 'Escape') {
    if (battle.path || battle.moved) cancel();
    else returnToTitle();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === ' ' && battle.path) cancel();
    confirm();
  } else if (directions[event.key] && !battle.moved) {
    event.preventDefault();
    const [dx,dy] = directions[event.key];
    const origin = tiles[battle.target ?? battle.position];
    const next = tileAt(origin.x + dx, origin.y + dy);
    if (next && (battle.routes.has(next.id) || next.id === battle.position)) {
      battle.select(next.id);
      field.centerOn(next.id);
      refresh();
    }
  }
});

window.addEventListener('resize', () => {
  press = null;
  if (battle) field.resize(battle);
  else intro.reset();
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.08, (now - (previousTime ?? now)) / 1000);
  previousTime = now;
  if (!battle) return intro.draw(dt);
  if (battle.active.enemy && !walk) {
    enemyDelay -= dt;
    if (enemyDelay <= 0) {
      advance();
      refresh();
    }
  }
  if (walk) {
    walk.progress += dt * 4.6;
    if (walk.progress >= walk.steps.length - 1) {
      walk = null;
      field.centerOn(battle.position);
      refresh();
    }
  }
  field.draw(battle, walk, dt);
}
intro.reset();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  const controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) return;
    if (battle) updateReady = true;
    else location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(console.warn);
    });
  }).catch(console.warn);
}
