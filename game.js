import { opening } from './opening.js';
import { Battle, tiles, tileAt, initialZombieCount, maxZombieCount, clampZombieCount } from './tactics.js';
import { Field, zoomLevels, defaultZoomLevel, pinchStep } from './field.js';
import { survivor, zombieSprite } from './art.js';

const byId = id => document.getElementById(id);
const title = byId('title'), game = byId('game');
const canvas = byId('field'), primary = byId('primary'), secondary = byId('secondary');
const intro = opening(byId('cemetery'));
const field = new Field(canvas, byId('sky'));
const hud = byId('hud'), tags = byId('targets'), damage = byId('damage'), result = byId('result');
const previousTarget = byId('previous-target'), nextTarget = byId('next-target');

const icons = {
  sword: 'M11 0h3v3h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1h1v1h1v2H7v-1H6v-1H5v1H4v1H3v1H0v-3h1v-1h1V9h1V8H2V7H1V5h2v1h1v1h1V6h1V5h1V4h1V3h1V2h1V1h1z',
  arrow: 'M3 1h4v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1H9v1H8v1H7v1H3v-2h1v-1h1V9h1V8h1V6H6V5H5V4H4V3H3z',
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
  portrait.fillStyle = unit.enemy ? '#88465a' : ivy ? '#7862a2' : '#54819a';
  portrait.fillRect(0, 0, 29, 29);
  portrait.fillStyle = unit.enemy ? '#512e48' : ivy ? '#45316a' : '#315372';
  for (let i = 0; i < 29; i++) portrait.fillRect(0, 28 - i, i, 1);
  if (unit.enemy) return zombieSprite(portrait, 14, 38, 1, 0, 0, true);
  survivor(portrait, 14, 38, 1, false, 0, 0, ivy);
}

function showOrder() {
  byId('wave-count').textContent = 'Field 01 · ' + battle.living.filter(u => u.enemy).length + ' Zombies';
  const order = byId('order');
  order.classList.toggle('enemy', battle.active.enemy);
  order.replaceChildren();
  const count = Math.min(3, battle.living.length);
  for (let i = 0; i < count; i++) {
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
  byId('hp').textContent = battle.active.hp;
}

let battle = null, walk = null, effect = null, press = null, hintTimer, previousTime;
const boardPointers = new Map();
let pinch = null;
function resetBoardInput() {
  press = pinch = null;
  boardPointers.clear();
  canvas.style.cursor = 'grab';
}
let updateReady = false;
let selectedCount = initialZombieCount;
const autoEndDelay = 1;
let autoEndElapsed = 0;

// A manifest lock works in supported installed apps. In other browsers,
// keep the game paused until the phone is turned sideways.
const portraitPhone = matchMedia('(orientation: portrait) and (max-width: 700px) and (any-pointer: coarse)');
const touchDevice = matchMedia('(any-pointer: coarse)');
const rotateNotice = byId('rotate-notice');
const rotateButton = byId('rotate');
function syncMenuInteractivity() {
  const paused = portraitPhone.matches;
  title.inert = game.inert = paused || !result.hidden;
  result.inert = paused;
}
function syncOrientation() {
  const paused = portraitPhone.matches;
  rotateNotice.hidden = !paused;
  syncMenuInteractivity();
  resetBoardInput();
  rotateButton.hidden = typeof screen.orientation?.lock !== 'function';
  if (!paused && battle) refresh();
}
async function requestLandscape(fullscreen = false) {
  if (!touchDevice.matches || typeof screen.orientation?.lock !== 'function') return;
  try {
    await screen.orientation.lock('landscape');
  } catch {
    if (!fullscreen || !document.documentElement.requestFullscreen || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen();
      await screen.orientation.lock('landscape');
    } catch {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  }
}
rotateButton.onclick = () => requestLandscape(true);
portraitPhone.addEventListener('change', syncOrientation);
syncOrientation();
if (matchMedia('(display-mode: standalone)').matches) requestLandscape();


function canAct() {
  return !portraitPhone.matches && battle && !walk && !effect && !battle.active.enemy && !battle.outcome;
}

function positionTags() {
  if (!tags.childElementCount) return;
  const center = field.screenPoint(battle.position, 18);
  const gap = 6 + 14 * canvas.clientWidth / canvas.width;
  const sides = [[], []];
  for (const button of tags.children) {
    const point = field.screenPoint(Number(button.dataset.tile), 18);
    const left = point.x < center.x;
    button.classList.toggle('left', left);
    button.style.left = Math.round(point.x + (left ? -gap : gap)) + 'px';
    sides[+left].push({button, y: point.y});
  }
  for (const side of sides) {
    side.sort((a,b) => a.y - b.y);
    if (side.length === 2) {
      const spread = Math.max(0, (26 - side[1].y + side[0].y) / 2);
      side[0].y -= spread;
      side[1].y += spread;
    }
    for (const item of side) item.button.style.top = Math.round(item.y) + 'px';
  }
}

function showTargets() {
  tags.replaceChildren();
  if (!canAct() || battle.path) return;
  for (const unit of battle.targets) {
    const tag = document.createElement('button');
    tag.dataset.tile = unit.position;
    tag.className = 'target-tag';
    tag.classList.toggle('selected', unit.position === battle.target);
    tag.setAttribute('aria-label', 'Target ' + unit.name + ', ' + unit.hp + ' HP');
    tag.innerHTML = '<i>' + icon('sword') + '</i>' + unit.name.replace('Zombie ', '');
    tag.onclick = () => choose(unit.position);
    tags.append(tag);
  }
  positionTags();
}

function showForecast(hit) {
  const enemy = battle.active.enemy;
  const pending = hit && !effect && !enemy;
  hud.classList.toggle('preview', !!hit);
  hud.classList.toggle('resolving', !!hit && !pending);
  byId('forecast').hidden = byId('target-line').hidden = !hit;
  if (!hit) return;
  const {target, before, after} = hit;
  const choices = battle.targets;
  const multiple = pending && choices.length > 1;
  previousTarget.hidden = nextTarget.hidden = !multiple;
  let caption;
  if (effect) caption = after ? battle.active.name + ' hit ' + target.name : target.name + ' defeated';
  else if (enemy) caption = battle.active.name + ' targets ' + target.name;
  else {
    const count = multiple ? '<b>Target ' + (choices.indexOf(target) + 1) + '/' + choices.length + '</b> · ' : '';
    const lastEnemy = !after && battle.living.filter(u => u.enemy).length === 1;
    caption = count + (lastEnemy ? 'Strike wins battle' : battle.moved ? 'Strike ends turn' : 'Move after strike');
  }
  byId('target-caption').innerHTML = caption;
  drawPortrait(byId('target-portrait'), target);
  byId('target-name').textContent = target.name;
  byId('before').textContent = before;
  byId('after').textContent = after;
  byId('after').classList.toggle('fatal', !after);
  byId('ko').hidden = !!after;
  byId('remaining').style.width = (after / target.maxHp * 100) + '%';
  byId('loss').style.width = (hit.damage / target.maxHp * 100) + '%';
  byId('power').textContent = hit.damage + ' DMG';
  byId('accuracy').textContent = effect ? 'HIT' : '100% HIT';
}

function refresh() {
  clearTimeout(hintTimer);
  byId('turn').textContent = 'Turn ' + String(battle.turn).padStart(2, '0');
  const hit = effect || battle.forecast;
  showForecast(hit);
  showTargets();
  primary.disabled = !canAct();
  secondary.hidden = !canAct() || (!hit && !battle.canUndo && !battle.path);
  const undo = battle.canUndo && !hit;
  secondary.title = undo ? 'Undo move' : 'Cancel selection';
  secondary.setAttribute('aria-label', secondary.title);
  secondary.innerHTML = hit ? 'Cancel' : '<i>' + icon(undo ? 'undo' : 'cancel') + '</i>';
  let hint = '';
  if (hit) {
    primary.innerHTML = '<i>' + icon('sword') + '</i>Strike';
  } else if (battle.active.enemy) {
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
    if (!battle.outcome && battle.actionsComplete) hint = 'Turn complete. Ending in 1s…';
    else if (battle.attacked) hint = battle.routes.size ? 'Strike complete. Move or end turn.' : 'No moves left. End your turn.';
    else if (battle.targets.length) hint = battle.moved ? 'Tap a red target to attack' : 'Blue to move · Red to attack';
    else hint = battle.moved ? 'Move complete. End your turn.' : 'Choose a blue tile';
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
  const level = field.zoomLevel + 1;
  const widestNext = level === zoomLevels.length;
  zoom.title = 'Zoom ' + level + ' of ' + zoomLevels.length + ' · ' + (widestNext ? 'Zoom out' : 'Zoom in');
  zoom.setAttribute('aria-label', zoom.title);
  zoom.innerHTML = '<i>' + icon(widestNext ? 'minus' : 'plus') + '</i><span class="zoom-level">' + level + '/' + zoomLevels.length + '</span>';
}

function setZombieCount(count) {
  selectedCount = clampZombieCount(count);
  byId('zombie-count').textContent = selectedCount;
  byId('less').disabled = selectedCount <= 1;
  byId('more').disabled = selectedCount >= maxZombieCount;
}

function openBattleMenu(replay = false) {
  resetBoardInput();
  const outcome = replay ? battle.outcome : 'New Battle';
  byId('outcome').textContent = outcome;
  byId('outcome').classList.toggle('defeat', outcome === 'Defeat');
  byId('summary').textContent = replay
    ? (outcome === 'Victory' ? 'Meadow Ridge is clear' : 'No survivors left') + ' · Turn ' + battle.turn
    : 'Meadow Ridge';
  byId('start-label').textContent = replay ? 'Play Again' : 'Start Battle';
  setZombieCount(replay ? battle.zombieCount : initialZombieCount);
  result.hidden = false;
  syncMenuInteractivity();
  byId('again').focus({ preventScroll: true });
}

function startGame(count = initialZombieCount) {
  if (updateReady) {
    try { sessionStorage.setItem('restart-zombies', String(clampZombieCount(count))); } catch {}
    return location.reload();
  }
  result.hidden = true;
  syncMenuInteractivity();
  damage.hidden = true;
  resetBoardInput();
  walk = effect = null;
  autoEndElapsed = 0;
  title.hidden = true;
  game.hidden = false;
  battle = new Battle(count);
  showOrder();
  field.zoomLevel = defaultZoomLevel;
  field.resize(battle);
  zoomLabel();
  refresh();
  canvas.focus({ preventScroll: true });
}

function returnToTitle() {
  if (updateReady) return location.reload();
  clearTimeout(hintTimer);
  resetBoardInput();
  battle = walk = effect = null;
  autoEndElapsed = 0;
  result.hidden = true;
  syncMenuInteractivity();
  game.hidden = true;
  title.hidden = false;
  intro.reset();
  byId('play').focus({ preventScroll: true });
}

let enemyDelay = 0;
function aimEnemy() {
  const target = battle.targets[0];
  if (target) battle.select(target.position);
  enemyDelay = target ? .56 : battle.moved ? .14 : .36;
}

function advance() {
  autoEndElapsed = 0;
  resetBoardInput();
  battle.endTurn();
  field.hover = null;
  showOrder();
  field.centerOn(battle.position);
  if (battle.active.enemy) {
    const steps = battle.pursue();
    walk = steps ? { steps, progress: 0 } : null;
    if (!walk) aimEnemy();
  }
}

function strike() {
  const hit = battle.strike();
  if (!hit) return;
  effect = { ...hit, progress: 0 };
  damage.innerHTML = '−' + hit.damage + (hit.after ? '' : ' <strong>KO</strong>');
  if (!hit.after) showOrder();
}

function finishStrike() {
  effect = null;
  damage.hidden = true;
  if (battle.outcome) {
    openBattleMenu(true);
  } else if (battle.active.enemy) advance();
  refresh();
}

function confirm() {
  if (!canAct()) return;
  field.hover = null;
  resetBoardInput();
  if (battle.forecast) {
    strike();
  } else if (battle.path) {
    walk = { steps: battle.move(), progress: 0 };
  } else {
    advance();
  }
  refresh();
  canvas.focus({ preventScroll: true });
}

function cancel() {
  if (!canAct()) return;
  if (battle.target !== null) battle.select(null);
  else if (battle.canUndo) {
    battle.undo();
    autoEndElapsed = 0;
    field.centerOn(battle.position);
  }
  field.hover = null;
  refresh();
  canvas.focus({ preventScroll: true });
}

function choose(id) {
  if (!canAct()) return;
  const occupant = battle.living.find(u => u.position === id);
  if (id === null || id === battle.position) {
    battle.select(null);
    refresh();
  } else if (battle.targets.includes(occupant)) {
    // Repeated taps on the board only aim. Strike commits the attack.
    battle.select(id);
    field.hover = null;
    field.centerOn(battle.position);
    refresh();
    canvas.focus({ preventScroll: true });
  } else if (battle.forecast) cancel();
  else if (occupant) notice(occupant.name + ' · ' + occupant.hp + ' HP' +
    (occupant.enemy ? battle.attacked ? ' · Already attacked' : ' · Out of reach' : ''));
  else if (battle.moved) notice('End your turn to move again');
  else if (tiles[id].object) notice('This tile is blocked');
  else if (!battle.routes.has(id)) notice('Out of range');
  else if (id === battle.target) confirm();
  else {
    battle.select(id);
    refresh();
  }
}

function cycle(direction) {
  if (!canAct() || !battle.targets.length) return;
  battle.cycleTarget(direction);
  field.centerOn(battle.position);
  field.hover = null;
  refresh();
  canvas.focus({ preventScroll: true });
}

previousTarget.onclick = () => cycle(-1);
nextTarget.onclick = () => cycle(1);
byId('again').onclick = () => startGame(selectedCount);
byId('more').onclick = () => setZombieCount(selectedCount + 1);
byId('less').onclick = () => setZombieCount(selectedCount - 1);
byId('exit').onclick = returnToTitle;
byId('play').onclick = () => { requestLandscape(); openBattleMenu(); };
byId('back').onclick = returnToTitle;
byId('zoom').onclick = () => {
  resetBoardInput();
  field.zoomLevel = (field.zoomLevel + 1) % zoomLevels.length;
  field.reframe(battle);
  zoomLabel();
  refresh();
  if (canAct() && !battle.forecast) notice('Drag to pan the map');
  canvas.focus({ preventScroll: true });
};
primary.onclick = confirm;
secondary.onclick = cancel;

function pinchGeometry() {
  const [a, b] = boardPointers.values();
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.max(16, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}

canvas.onpointerdown = event => {
  if (!canAct() || event.button !== 0) return;
  if (boardPointers.size && (event.pointerType !== 'touch' ||
      [...boardPointers.values()].some(point => point.type !== 'touch'))) return;
  if (boardPointers.size >= 2 || (!boardPointers.size && !event.isPrimary)) return;
  canvas.setPointerCapture(event.pointerId);
  boardPointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
  if (boardPointers.size === 2) {
    const geometry = pinchGeometry();
    pinch = { midpoint: geometry, reference: geometry.distance };
    press = null; // Neither finger may commit a tile selection after pinching.
    field.hover = null;
    return;
  }
  press = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: field.panX, panY: field.panY };
};
canvas.onpointermove = event => {
  if (!canAct()) return;
  const pointer = boardPointers.get(event.pointerId);
  if (pointer) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pinch && boardPointers.size === 2) {
      const geometry = pinchGeometry();
      const { level, reference } = pinchStep(field.zoomLevel, pinch.reference, geometry.distance);
      const changed = level !== field.zoomLevel;
      field.zoomAt(level, battle, pinch.midpoint, geometry);
      pinch = { midpoint: geometry, reference };
      if (changed) zoomLabel();
      positionTags();
      return;
    }
  }
  if (press && press.id === event.pointerId) {
    const dx = event.clientX - press.x, dy = event.clientY - press.y;
    if (Math.hypot(dx, dy) > 8) press.dragged = true;
    if (press.dragged) {
      canvas.style.cursor = 'grabbing';
      field.hover = null;
      field.pan(press.panX + dx * canvas.width / canvas.clientWidth,
        press.panY + dy * canvas.height / canvas.clientHeight);
      positionTags();
    }
  } else if (!boardPointers.size && event.pointerType === 'mouse') {
    field.hover = field.hit(event.clientX, event.clientY, battle.targets);
  }
};
function finishPointer(event, cancelled = false) {
  if (!boardPointers.delete(event.pointerId)) return;
  // Once a pinch ends, ignore the remaining finger until it is lifted.
  if (pinch) pinch = null;
  if (press?.id === event.pointerId) {
    const tapped = !cancelled && !press.dragged;
    press = null;
    if (tapped && canAct()) choose(field.hit(event.clientX, event.clientY, battle.targets));
  }
  canvas.style.cursor = 'grab';
}
canvas.onpointerup = event => finishPointer(event);
canvas.onpointercancel = event => finishPointer(event, true);
canvas.onlostpointercapture = event => finishPointer(event, true);
canvas.onpointerleave = () => { field.hover = null; };

document.addEventListener('keydown', event => {
  if (portraitPhone.matches) return;
  if (event.target.tagName === 'BUTTON' && ['Enter',' '].includes(event.key)) return;
  if (!result.hidden) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      setZombieCount(selectedCount + (event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      returnToTitle();
    } else if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      startGame(selectedCount);
    }
    return;
  }
  if (!battle) {
    if (event.key === 'Enter' && !event.repeat) openBattleMenu();
    return;
  }
  if (!canAct()) return;
  const directions = { ArrowLeft: [-1,0], ArrowUp: [0,-1], ArrowDown: [0,1], ArrowRight: [1,0] };
  if (event.key === 'Escape') {
    if (battle.target !== null || battle.canUndo) cancel();
    else returnToTitle();
  } else if (event.key.toLowerCase() === 'a' || (battle.forecast && directions[event.key])) {
    event.preventDefault();
    cycle(event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === ' ' && battle.forecast) return cancel();
    if (event.key === ' ' && battle.path) cancel();
    confirm();
  } else if (directions[event.key] && !battle.moved) {
    event.preventDefault();
    const [dx,dy] = directions[event.key];
    const origin = tiles[battle.target ?? battle.position];
    const next = tileAt(origin.x + dx, origin.y + dy);
    if (next && (battle.routes.has(next.id) || next.id === battle.position || battle.targets.some(u => u.position === next.id))) {
      battle.select(next.id);
      field.centerOn(next.id);
      refresh();
    }
  }
});

window.addEventListener('resize', () => {
  resetBoardInput();
  if (battle) {
    field.resize(battle);
    positionTags();
  }
  else intro.reset();
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.08, (now - (previousTime ?? now)) / 1000);
  previousTime = now;
  if (portraitPhone.matches) return;
  if (!battle) return intro.draw(dt);
  if (effect) {
    effect.progress += dt / .72;
    if (effect.progress >= 1) finishStrike();
    else if (effect.progress > .23) {
      const point = field.screenPoint(effect.target.position, 40);
      damage.hidden = false;
      damage.style.left = Math.max(46, Math.min(canvas.clientWidth - 46, point.x)) + 'px';
      damage.style.top = Math.max(48, point.y - 30 * (effect.progress - .23)) + 'px';
    }
  } else if (walk) {
    walk.progress += dt * 4.6;
    if (walk.progress >= walk.steps.length - 1) {
      walk = null;
      field.centerOn(battle.position);
      if (battle.active.enemy) aimEnemy();
      refresh();
    }
  } else if (battle.active.enemy && !battle.outcome) {
    enemyDelay -= dt;
    if (enemyDelay <= 0) {
      if (battle.forecast) strike();
      else advance();
      refresh();
    }
  } else if (!battle.active.enemy && !battle.outcome && battle.actionsComplete) {
    // Wait after animations, and pause the countdown in portrait mode.
    autoEndElapsed += dt;
    if (autoEndElapsed >= autoEndDelay) {
      advance();
      refresh();
    }
  } else {
    autoEndElapsed = 0;
  }
  field.draw(battle, walk, dt, effect);
}
intro.reset();
try {
  const requestedCount = sessionStorage.getItem('restart-zombies');
  if (requestedCount !== null) {
    sessionStorage.removeItem('restart-zombies');
    startGame(Number(requestedCount));
  }
} catch {}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  const controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) return;
    if (battle || !result.hidden) updateReady = true;
    else location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(console.warn);
    });
  }).catch(console.warn);
}
