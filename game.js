import { resolveEnemyPhase, applySnapshot } from './src/core/enemy-phase.js';
import { balance } from './src/core/fatigue.js';
import { showResources, showPlans, showStaminaPreview, showChoices } from './src/commands.js';
import { playUI } from './src/audio/ui/ui.js';
import { chooseAttack, setAnimationsActive } from './src/rendering/animations.js';
import { TacticalCamera, setCameraActive, contact } from './src/rendering/camera.js';
import { setGrassActive } from './src/art/objects/tall-grass.js';
import { addVoices, resetVoices, updateVoices, stopVoices } from './src/audio/zombies/moans.js';
import { setStepsActive } from './src/audio/footsteps/steps.js';
import { pace } from './src/core/meadow-ridge.js';
import { Arrival } from './src/rendering/arrival.js';
import { setupSaveMenu } from './src/save-menu.js';
import { platform } from './bootstrap.js';
import { unlockAudio, playImpact, playStep } from './src/audio/impact.js';
import { setWindActive, cycleWind } from './src/audio/environment/wind/wind.js';
import { opening } from './src/rendering/opening.js';
import { missions, meadow, escape, nextTutorial } from './src/core/missions.js';
import { Battle, initialZombieCount, clampZombieCount } from './src/core/tactics.js';
import { Field, zoomLevels, pinchStep } from './src/rendering/field.js';
import { survivor, zombieSprite, zombieLook } from './src/art/index.js';

const byId = id => document.getElementById(id);
const title = byId('title'), game = byId('game');
const canvas = byId('field'), primary = byId('primary'), secondary = byId('secondary');
const intro = opening(byId('cemetery'));
const field = new Field(canvas, byId('sky'));
const director = new TacticalCamera(field);
const hud = byId('hud'), tags = byId('targets'), damage = byId('damage'), result = byId('result');
const previousTarget = byId('previous-target'), nextTarget = byId('next-target');

const icons = {
  menu: 'M0 1h14v2H0z M0 6h14v2H0z M0 11h14v2H0z',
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
  const lia = unit.name === 'Lia';
  portrait.fillStyle = unit.enemy ? '#88465a' : lia ? '#7862a2' : '#54819a';
  portrait.fillRect(0, 0, 29, 29);
  portrait.fillStyle = unit.enemy ? '#512e48' : lia ? '#45316a' : '#315372';
  for (let i = 0; i < 29; i++) portrait.fillRect(0, 28 - i, i, 1);
  if (unit.enemy) return zombieSprite(portrait, 14, 38, 1, 0, 0, true, 0, 0, false, zombieLook(unit));
  survivor(portrait, 14, 38, 1, false, 0, 0, unit.name);
}

function showOrder() {
  updateGoal();
  const order = byId('order');
  order.classList.toggle('enemy', battle.active.enemy);
  order.replaceChildren();
  const count = Math.min(3, battle.living.length);
  for (let i = 0; i < count; i++) {
    const unit = battle.upcoming(i + Number(!battle.active.hp));
    const entry = document.createElement('div');
    entry.className = 'panel';
    const label = i === 0 ? 'Now' : i === 1 ? 'Next' : 'Later';
    entry.innerHTML = '<canvas width="29" height="29"></canvas><div><small>' + label + '</small>' + unit.name.replace('Zombie ', '') + '</div>';
    drawPortrait(entry.firstChild, unit);
    order.append(entry);
  }
  drawPortrait(byId('portrait'), battle.active);
  showResources(battle.active);
}

let arrival = null, resting = false, planningDefense = false;
let battle = null, walk = null, effect = null, press = null, hintTimer, previousTime;
let enemyPhase = null, pendingAttack = null;
const options = byId('options');
const missionBanner = byId('mission-banner');
let bannerTimer;
missionBanner.hidden = true;

function dismissMissionBanner(resume = true) {
  clearTimeout(bannerTimer);
  missionBanner.hidden = true;
  if (resume) {
    syncMenuInteractivity();
    if (battle) refresh();
    canvas.focus({ preventScroll: true });
  }
}

function showMissionBanner(warning = false) {
  clearTimeout(bannerTimer);
  missionBanner.dataset.mode = warning ? 'warning' : 'intro';
  byId('banner-heading').textContent = warning ? 'Backpack required' : 'Meadow Ridge';
  byId('banner-warning').hidden = !warning;
  byId('banner-continue').hidden = !warning;
  missionBanner.hidden = false;
  resetBoardInput();
  syncMenuInteractivity();
  if (warning) byId('banner-continue').focus({ preventScroll: true });
  else {
    missionBanner.focus({ preventScroll: true });
    bannerTimer = setTimeout(dismissMissionBanner, 4500);
  }
}
byId('banner-continue').onclick = () => dismissMissionBanner();
const saveMenu = setupSaveMenu({
  getBattle: () => enemyPhase ? null : battle, field, resetInput: resetBoardInput, resume: showBattle, notice,
});
options.onclose = () => {
  if (battle && !portraitPhone.matches && result.hidden) canvas.focus({ preventScroll: true });
};
const boardPointers = new Map();
let pinch = null;
function resetBoardInput() {
  press = pinch = null;
  boardPointers.clear();
  canvas.style.cursor = 'grab';
}
const progressKey = 'tatics-zombie.completedTutorials';
const completed = new Set();
let nextMission = null;
try {
  const ids = JSON.parse(localStorage.getItem(progressKey));
  if (Array.isArray(ids)) for (const id of ids) completed.add(id);
} catch { /* Keep progress in memory when storage is unavailable. */ }
let selectedMission = escape;

function selectMission(mission) {
  selectedMission = mission;
  byId('mission-name').textContent = mission.name;
  updateGoal();
}

function changeMission(direction) {
  const index = missions.indexOf(selectedMission);
  selectMission(missions[(index+direction+missions.length)%missions.length]);
}
byId('previous-mission').onclick = () => changeMission(-1);
byId('next-mission').onclick = () => changeMission(1);
const autoEndDelay = pace.autoEnd;
let autoEndElapsed = 0;

const { portraitPhone, requestLandscape } = platform;
function syncScene() {
  const enabled = !!battle && result.hidden && !document.hidden && !portraitPhone.matches;
  // Auto-load skips Play. Try immediately, retaining gesture handlers for autoplay restrictions.
  if (enabled) unlockAudio();
  setAnimationsActive(enabled);
  setCameraActive(enabled);
  setGrassActive(enabled);
  setWindActive(enabled);
  setStepsActive(enabled);
  if (!enabled) stopVoices();
}
document.addEventListener('visibilitychange', syncScene);
// Auto-loaded saves can skip the title screen's audio unlock gesture.
document.addEventListener('click', unlockAudio, { once: true, capture: true });
document.addEventListener('click', event => {
  const button = event.target.closest?.('button');
  if (button && !button.disabled && !button.classList.contains('target-tag')) playUI('confirm');
}, true);
function syncMenuInteractivity() {
  const paused = portraitPhone.matches;
  syncScene();
  title.inert = game.inert = paused || !result.hidden || !missionBanner.hidden;
  missionBanner.inert = paused;
  result.inert = paused;
  byId('menu').hidden = paused || !result.hidden || !!arrival || !missionBanner.hidden;
  if (paused) {
    byId('controls-dialog').close();
    byId('games').close();
    options.close();
  }
}
function syncOrientation() {
  const paused = portraitPhone.matches;
  syncMenuInteractivity();
  resetBoardInput();
  if (!paused && battle) refresh();
}
platform.initialize(syncOrientation, () => Boolean(battle || !result.hidden));
syncOrientation();

function canAct() {
  return missionBanner.hidden && !arrival && !portraitPhone.matches && battle && !enemyPhase && !walk && !effect && field.pickup == null && !battle.active.enemy && !battle.outcome;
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
  if (!canAct() || battle.path || resting || planningDefense) return;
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
  showStaminaPreview(battle,pending && hit.attack);
  hud.classList.toggle('preview', !!hit || !byId('stamina-preview').hidden);
  hud.classList.toggle('resolving', !!hit && !pending);
  byId('forecast').hidden = byId('target-line').hidden = !hit;
  if (!hit) return;
  const {target, before, after} = hit;
  const choices = battle.targets;
  const multiple = pending && !battle.path && choices.length > 1;
  previousTarget.hidden = nextTarget.hidden = !multiple;
  byId('target-line').hidden = pending && !multiple;
  let caption;
  if (enemy) {
    const d = hit.defense;
    const reserve = target.stamina - (effect && !effect.pendingState ? 0 : d.cost);
    caption = (hit.followUp ? 'Follow-up' : 'Attack') + ' · ' + d.name +
      ' −' + d.cost + ' ST → ' + reserve + ' ST' + (d.counter ? ' · ' + d.counter + ' returned' : '');
  } else if (effect) {
    caption = effect.offense.name + ' · ' + battle.actions + ' AP · ' + battle.active.stamina + ' ST left';
  } else {
    caption = 'Change target';
  }
  byId('target-caption').textContent = caption;
  drawPortrait(byId('target-portrait'), target);
  byId('target-name').textContent = target.name;
  byId('before').textContent = before;
  byId('after').textContent = after;
  byId('after').classList.toggle('fatal', !after);
  byId('ko').hidden = !!after;
  byId('remaining').style.width = (after / target.maxHp * 100) + '%';
  byId('loss').style.width = (hit.damage / target.maxHp * 100) + '%';
  byId('power').textContent = hit.damage + ' DMG';
  const offense = effect ? effect.offense : hit.attack;
  byId('accuracy').textContent = offense?.second ? 'Push 2 × 1' : offense?.push ? 'Push ' + offense.displacement.length + '/' + offense.push :
    hit.defense ? hit.defense.name : hit.valid ? '100% HIT' : 'Unavailable';
}

function updateGoal() {
  const alive = battle?.living.filter(u => !u.enemy) ?? [];
  const exited = alive.filter(u => battle.tiles[u.position].exit).length;
  const mission = battle?.mission ?? selectedMission;
  const needsPack = mission.packId != null;
  byId('options-pack').hidden = !needsPack;
  byId('exit-objective').textContent = mission.objective;
  byId('restart').hidden = !battle;
  const collected = !needsPack || !!battle?.hasPack;
  const extracted = collected && alive.length > 0 && exited === alive.length;
  const warning = mission.triggerId && battle?.waveState === 'warned';
  const goal = warning ? (battle.turn < battle.eligibleTurn ? '3 incoming · After your next turn' :
    battle.active.enemy ? '3 incoming · This enemy phase' : '3 incoming · After this turn') : !needsPack ? mission.objective : (battle?.hasBonusPack ? '★ ' : '') +
    (collected ? mission.objective + ' · ' + exited + '/' + alive.length : mission.packObjective);
  const caption = byId('wave-count');
  if (caption.textContent !== goal) caption.textContent = goal;
  caption.dataset.phase = collected ? 'exit' : 'pack';
  byId('options-pack').classList.toggle('complete', collected);
  byId('pack-status').textContent = collected ? 'Complete' : 'Pending';
  byId('options-exit').classList.toggle('complete', extracted);
  byId('exit-status').textContent = extracted ? 'Complete' : collected && needsPack ? exited + '/' + alive.length : 'Pending';
}

function refresh(armedChoice = null) {
  if (!walk) updateGoal();
  showResources(battle.active);
  clearTimeout(hintTimer);
  byId('turn').textContent = 'Turn ' + String(battle.turn).padStart(2,'0');
  const hit = effect || battle.forecast;
  const enabled = canAct() && !battle.actionsComplete;
  showForecast(hit);
  showTargets();
  // Rebuilding the option buttons loses native double-click events. Only a
  // consecutive tap on the same option confirms, even for the default choice.
  showChoices(battle,enabled,key=>{
    if (armedChoice === key) confirm();
    else refresh(key);
  });
  byId('warning-hint').hidden = !battle.path || !battle.warnings.includes(battle.target);
  hud.classList.toggle('planning',!!battle.path);
  const selected = battle.target !== null || resting || planningDefense;
  const undo = battle.canUndo && !selected;
  const defend = byId('defend'), rest = byId('rest');
  defend.hidden = !enabled || !!hit || !!battle.path || resting || planningDefense;
  rest.hidden = defend.hidden || !battle.restRecovery;
  byId('defense-plan').hidden = !planningDefense;
  if (!defend.hidden) {
    defend.innerHTML = 'Defense<small>'+balance.defenses[battle.active.defense].name+'</small>';
    rest.innerHTML = 'Rest<small>+' + battle.restRecovery + ' ST</small>';
    rest.title = battle.adjacent.length + ' adjacent · +' + battle.restRecovery + ' stamina for 1 AP';
  }
  if (planningDefense) showPlans(battle.active,key=>{
    battle.setDefense(key);
    clearPanels();
    refresh();
    canvas.focus({preventScroll:true});
  });
  primary.disabled = !enabled || (!!hit && !hit.valid) || (!!battle.path && !battle.movement);
  primary.hidden = primary.disabled && canAct();
  secondary.hidden = !canAct() || (!selected && !undo);
  secondary.title = undo ? 'Undo move' : 'Cancel selection';
  secondary.setAttribute('aria-label', secondary.title);
  secondary.innerHTML = hit ? 'Cancel' : '<i>' + icon(undo ? 'undo' : 'cancel') + '</i>';
  let hint = '';
  if (hit) {
    const label = hit.attack?.push ? 'Shove' : 'Strike';
    primary.innerHTML = '<i>' + icon('sword') + '</i>' + (battle.path ? 'Move + ' + (hit.attack?.push ? 'Shove' : 'Attack') : label);
  } else if (battle.active.enemy) {
    primary.textContent = 'Enemy';
    hint = battle.emerging.length ? 'Zombies emerging' : walk?.motions?.size > 1 ? walk.motions.size + ' zombies moving' : battle.active.name + (walk ? ' is moving' : ' holds position');
  } else if (walk) {
    primary.textContent = 'Moving';
    hint = 'On the move…';
  } else if (field.pickup != null) {
    primary.textContent = 'Picking up';
    hint = battle.position === battle.mission.bonusPackId ? '★ Blue pack recovered' : 'Yellow pack recovered · Head for the exit';
  } else if (planningDefense) {
    primary.textContent = 'Done';
  } else if (resting) {
    primary.textContent = 'Rest +' + battle.restRecovery;
    hint = '1 AP · +' + battle.restRecovery + ' ST · ' + battle.adjacent.length + ' adjacent';
  } else if (battle.path) {
    primary.innerHTML = '<i>' + icon('boot') + '</i>Move';
  } else if (battle.canPickUp) {
    primary.textContent = 'Pick Up';
    hint = (battle.position === battle.mission.bonusPackId ? 'Blue pack' : 'Yellow pack') + ' · 1 AP';
  } else {
    const gain = battle.passRecovery;
    primary.innerHTML = 'End Turn' + (gain ? '<small>+' + gain + ' ST</small>' : '<i>' + icon('next') + '</i>');
    if (battle.actionsComplete) hint = 'Turn complete';
    else if (battle.adjacent.length >= 2) hint = 'Surrounded';
    else if (battle.adjacent.length) hint = '1 adjacent · Keep ST for defense';
    else if (battle.routes.size) hint = 'Choose a blue tile or a walker';
    else hint = 'End the turn to rest';
  }
  if (battle.mission.triggerId && battle.waveState === 'warned' && !selected && !battle.active.enemy) {
    hint = 'Stay in the hallway to face them one at a time.';
  } else if (battle.pendingTraps.length && !selected && !battle.active.enemy) {
    hint = battle.warnings.length + ' clouds · Reinforcements this enemy phase';
  }
  byId('hint').textContent = hint;
}

function clearPanels() {
  resting = planningDefense = false;
}

function openAction(kind) {
  if (!canAct() || battle.actionsComplete || (kind === 'rest' && !battle.restRecovery)) return;
  battle.select(null);
  field.cursor = null;
  if (kind === 'rest') {
    planningDefense = false;
    resting = !!battle.restRecovery;
  } else {
    resting = false;
    planningDefense = !planningDefense;
  }
  refresh();
  canvas.focus({preventScroll:true});
}
byId('defend').onclick = () => openAction('defense');
byId('rest').onclick = () => openAction('rest');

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

function openBattleMenu(replay = false) {
  dismissMissionBanner(false);
  resetBoardInput();
  const win = replay && battle.outcome === 'Victory';
  byId('chapter').textContent = replay ? battle.mission.name : 'The Last Broadcast   /   01';
  byId('outcome').textContent = replay ? (win ? 'Mission complete' : 'Mission failed') : 'Meadow Ridge';
  byId('outcome').classList.toggle('defeat', replay && !win);
  byId('summary').textContent = replay
    ? (selectedMission.indoor ? battle.units[0].name + (win ? ' made it out.' : ' was overrun.') :
      selectedMission === escape ? (win ? 'Finn outran the horde.' : 'The horde caught Finn.') :
      win ? 'The supplies made it to camp.' : 'Nobody made it back to camp.')
    : 'Dusk is closing in. Finn, Raul and Lia are carrying supplies back to camp along the ridge.';
  const info = byId('mission-info');
  info.replaceChildren();
  const humans = replay ? battle.units.filter(u => !u.enemy) : [];
  const details = replay ? [
    ['Survivors', humans.filter(u => u.hp).length + '/' + humans.length],
    ['Zombies killed', battle.units.filter(u => u.enemy && !u.hp).length],
    ['Damage taken', humans.reduce((sum,u) => sum + u.maxHp - u.hp,0)],
    ['Turns', battle.turn],
    ...(battle.mission.packId == null ? [] : [['Yellow pack', battle.hasPack ? 'Recovered' : 'Left behind'],
    ['Blue pack', battle.hasBonusPack ? 'Recovered' : 'Left behind']]),
  ] : [['01', 'Stand on the yellow pack and use Pick Up.'], ['02', 'Reach the exit. Get all living survivors onto the green tiles.'],
    ['★', 'Optional · Recover the blue pack near the bend.']];
  for (const [key,value] of details) {
    const label = document.createElement('strong'), detail = document.createElement('span');
    label.textContent = key;
    detail.textContent = value;
    info.append(label,detail);
  }
  info.classList.toggle('stats-view', replay);
  nextMission = win ? nextTutorial(battle.mission,completed) : null;
  if (nextMission) {
    completed.add(battle.mission.id);
    try { localStorage.setItem(progressKey,JSON.stringify([...completed])); }
    catch { /* The current session still tracks completed tutorials. */ }
    byId('next-label').textContent = 'Next · ' + nextMission.name;
  }
  byId('continue-mission').hidden = !nextMission;
  byId('again').classList.toggle('action',!nextMission);
  byId('start-label').textContent = replay ? 'Play Again' : 'Start Mission';
  result.hidden = false;
  syncMenuInteractivity();
  byId(nextMission ? 'continue-mission' : 'again').focus({ preventScroll: true });
}

function startGame(count = initialZombieCount) {
  if (platform.applyUpdate(clampZombieCount(count),selectedMission.id)) return;
  const next = new Battle(count,Math.random,selectedMission);
  showBattle({ battle: next, openingScene: true });
}

function showBattle({ battle: next, camera, openingScene = false }) {
  dismissMissionBanner(false);
  enemyPhase = pendingAttack = null;
  battle = next;
  selectMission(battle.mission);
  byId('map-title').textContent = battle.mission.name;
  canvas.setAttribute('aria-label',battle.mission.name + ' · ' + battle.mission.width + ' by ' + battle.mission.rows);
  arrival = null;
  if (openingScene) {
    arrival = battle.mission.dialogue ? new Briefing(battle.mission.dialogue) : new Arrival();
  }
  game.classList.toggle('cinematic', !!arrival);
  game.classList.toggle('overview', !!battle.mission.overview);
  byId('arrival').hidden = !arrival;
  byId('skip-intro').hidden = !arrival;
  byId('speech').hidden = true;
  result.hidden = true;
  clearPanels();
  field.emergence = 0;
  field.pickup = field.cursor = field.hover = null;
  resetVoices(battle.units);
  syncMenuInteractivity();
  damage.hidden = true;
  resetBoardInput();
  walk = effect = null;
  autoEndElapsed = 0;
  title.hidden = true;
  game.hidden = false;
  showOrder();
  field.termites.colonies.clear();
  director.reset();
  field.zoomLevel = camera?.zoomLevel ?? (battle.mission.indoor ? zoomLevels.length-1 : pace.zoom);
  field.resize(battle);
  if (camera) field.pan(camera.panX, camera.panY);
  if (!arrival && battle.cues.length) showCue();
  else if (battle.active.enemy) enemyAction();
  zoomLabel();
  refresh();
  canvas.focus({ preventScroll: true });
}

function finishArrival() {
  if (!arrival) return;
  const cue = arrival.cue;
  arrival = null;
  byId('speech').hidden = true;
  byId('arrival').hidden = true;
  game.classList.remove('cinematic');
  syncMenuInteractivity();
  if (cue) {
    field.centerOn(battle.position);
    if (enemyPhase || battle.active.enemy) enemyAction();
  } else if (battle.mission.indoor) field.centerOn(battle.mission.openingFocus);
  else if (battle.mission.overview) field.overview();
  else {
    field.centerOn(battle.position);
    showMissionBanner();
  }
  refresh();
}
byId('skip-intro').onclick = finishArrival;
function advanceDialogue() {
  if (arrival) arrival.next();
}
byId('speech').onclick = advanceDialogue;

function showDialogue(unit, text) {
  drawPortrait(byId('speaker'),unit);
  byId('speaker-name').textContent = unit.name;
  byId('line').textContent = text;
  byId('speech').hidden = false;
}

class Briefing {
  constructor(lines) {
    this.lines = lines;
    this.index = 0;
  }
  get line() { return [0,this.lines[this.index]]; }
  next() { this.index++; }
  tick() { return this.index < this.lines.length; }
  pose() { return undefined; }
}

function arrivalFrame(dt) {
  if (!arrival.tick(dt, (index, id) => {
    const unit = battle.units[index];
    if (unit) playStep(battle.tiles[id], unit.enemy, index % 2 * .065);
  })) return finishArrival();
  if (arrival.cue && battle.mission.traps) {
    field.centerOn(battle.units[0].position);
  } else if (battle.mission.indoor) {
    field.centerOn(arrival.cue && battle.waveState === 'warned' ? battle.mission.waveFocus : battle.mission.openingFocus);
  } else if (battle.mission.overview) field.overview();
  else {
    const focus = director.focus(arrival.focus(field.positions));
    field.pan(focus.x, focus.y);
  }
  const speech = byId('speech');
  speech.hidden = !arrival.line;
  if (arrival.line && byId('line').textContent !== arrival.line[1]) {
    const [index,text] = arrival.line;
    showDialogue(battle.units[index],text);
  }
  field.draw(battle,null,dt,null,arrival);
}

function returnToTitle() {
  if (platform.applyUpdate()) return;
  clearTimeout(hintTimer);
  resetBoardInput();
  dismissMissionBanner(false);
  battle = walk = effect = null;
  enemyPhase = pendingAttack = null;
  updateGoal();
  autoEndElapsed = 0;
  result.hidden = true;
  syncMenuInteractivity();
  game.hidden = true;
  title.hidden = false;
  intro.reset();
  byId('play').focus({ preventScroll: true });
}

let enemyDelay = 0;
function enemyAction() {
  if (!enemyPhase) {
    if (!battle.active.enemy || battle.outcome) return;
    enemyPhase = {...resolveEnemyPhase(battle), index:0};
  }
  const phase = enemyPhase;
  const event = phase.events[phase.index++];
  if (!event) {
    applySnapshot(battle,phase.final);
    enemyPhase = pendingAttack = null;
    director.turn(battle);
    showOrder();
    if (battle.outcome) openBattleMenu(true);
    else if (battle.cues.length) showCue();
    refresh();
    return;
  }
  if (event.kind === 'walk') {
    applySnapshot(battle,event.after);
    const motions = new Map(event.moves.map(move => [
      battle.units.find(unit=>unit.name===move.actor), {steps:move.steps, progress:0},
    ]));
    walk = {motions, remote:event.remote, progress:0};
    // A single walking actor retains the existing animation. The camera
    // never chases remote walkers, whether individually or in a group.
    director.turn(battle);
  } else {
    applySnapshot(battle,event.before);
    if (event.kind === 'wave') {
      field.emergence = 0;
      addVoices(battle.emerging);
      if (battle.mission.triggerId) field.centerOn(battle.mission.waveFocus);
      else if (battle.mission.overview && field.zoomLevel <= 2) field.overview();
    } else if (event.kind === 'cue') {
      showCue();
    } else if (event.kind === 'attack') {
      pendingAttack = event;
      director.aimEnemy(battle,battle.units.find(unit=>unit.name===event.hit.target));
      enemyDelay = pace.aim;
    }
  }
  showOrder();
  refresh();
}

function advance() {
  clearPanels();
  field.cursor = field.hover = null;
  autoEndElapsed = 0;
  resetBoardInput();
  battle.endTurn();
  director.turn(battle);
  if (battle.active.enemy && !battle.outcome) enemyAction();
  else {
    showOrder();
    if (battle.cues.length) showCue();
  }
}

function replayAttack() {
  const event = pendingAttack;
  pendingAttack = null;
  const hit = {...event.hit, target:battle.units.find(unit=>unit.name===event.hit.target)};
  presentStrike(hit, event.after);
}

function strike() {
  const hit = battle.strike();
  if (!hit) return;
  presentStrike(hit);
}

function presentStrike(hit, pendingState = null) {
  const attack = chooseAttack(battle.active);
  const focal = hit.target.position === hit.impactId ? hit.target : {position:hit.impactId};
  effect = { ...hit, offense:hit.attack, attack, progress:0, pendingState, timing:director.strike(battle,focal,pace.strike/attack.speed) };
  const label = hit.defense?.counter ? 'Counter −' + hit.defense.counter :
    hit.defense && !hit.damage ? 'Blocked' : hit.attack?.second ? 'Push 2 × 1' : hit.attack?.push && !hit.damage ? 'Push ' + hit.attack.displacement.length : '−' + hit.damage;
  damage.innerHTML = label + (!hit.after || !battle.active.hp || (pendingState && hit.defense?.counter >= battle.active.hp) ? ' <strong>KO</strong>' : '');
  if (!hit.after || !battle.active.hp) showOrder();
}

function showCue() {
  director.reset();
  arrival = new Briefing(battle.cues.splice(0));
  arrival.cue = true;
  game.classList.add('cinematic');
  byId('arrival').hidden = false;
  byId('skip-intro').hidden = true;
  syncMenuInteractivity();
}

function finishStrike() {
  effect = null;
  damage.hidden = true;
  if (enemyPhase) {
    enemyAction();
  } else if (battle.outcome) {
    openBattleMenu(true);
  } else if (battle.cues.length) showCue();
  else if (battle.active.enemy) enemyAction();
  refresh();
}

function confirm() {
  if (!canAct()) return;
  field.cursor = null;
  field.hover = null;
  resetBoardInput();
  if (battle.actionsComplete) return;
  if (planningDefense) clearPanels();
  else if (resting) {
    battle.rest();
    clearPanels();
  } else if (battle.path) {
    const enemy = battle.plannedEnemy, key = battle.attackKey;
    const steps = battle.move();
    if (steps) {
      walk = { enemy, key, steps, progress:0 };
      director.walk(steps);
    }
  } else if (battle.forecast) {
    strike();
  } else if (battle.pickUp()) {
    field.pickup = 0;
    director.show(battle.position);
  } else {
    advance();
  }
  refresh();
  canvas.focus({ preventScroll: true });
}

function cancel() {
  if (!canAct()) return;
  if (resting || planningDefense) clearPanels();
  else if (field.cursor != null) {
    field.cursor = null;
    battle.select(null);
    director.show(battle.position);
  } else if (battle.target !== null) battle.select(null);
  else if (battle.canUndo) {
    battle.undo();
    autoEndElapsed = 0;
    director.show(battle.position);
  }
  field.hover = null;
  refresh();
  canvas.focus({ preventScroll: true });
}

function choose(id) {
  if (!canAct()) return;
  field.cursor = null;
  if (resting || planningDefense) { clearPanels(); refresh(); }
  const occupant = battle.living.find(u => u.position === id);
  const pickup = id === battle.position && battle.canPickUp;
  const committing = pickup || (id != null && (id === battle.plannedEnemy?.position ||
    (id === battle.target && !battle.plannedEnemy)));
  if (id !== null) playUI(committing ? 'confirm' : 'cursor');
  if (pickup) {
    battle.select(null);
    return confirm();
  }
  if (id === null || id === battle.position) {
    battle.select(null);
    refresh();
  } else if (battle.targets.includes(occupant)) {
    // A second tap on the selected enemy confirms the pending strike.
    if (battle.target === id && battle.forecast) return confirm();
    battle.select(id);
    field.hover = null;
    // Keep the target under the finger so a second tap works at any zoom.
    refresh();
    canvas.focus({ preventScroll: true });
  } else if (occupant && occupant === battle.plannedEnemy) return confirm();
  else if (battle.planStrike(occupant)) {
    field.hover = null;
    refresh();
    canvas.focus({ preventScroll: true });
  } else if (battle.forecast) cancel();
  else if (occupant) notice(occupant.name + ' · ' + occupant.hp + ' HP' +
    (occupant.enemy ? ' · Out of reach' : ''));
  else if (battle.tiles[id].object) notice('This tile is blocked');
  else if (!battle.routes.has(id)) notice('Out of range');
  else if (id === battle.target && !battle.plannedEnemy) confirm();
  else {
    battle.select(id);
    refresh();
  }
}

function cycle(direction) {
  if (!canAct() || !battle.targets.length) return;
  field.cursor = null;
  clearPanels();
  battle.cycleTarget(direction);
  director.show(battle.target);
  field.hover = null;
  refresh();
  canvas.focus({ preventScroll: true });
}

previousTarget.onclick = () => cycle(-1);
nextTarget.onclick = () => cycle(1);
function continueMission() {
  if (!nextMission || result.hidden) return;
  const destination = nextMission;
  nextMission = null;
  selectMission(destination);
  if (destination === meadow) {
    returnToTitle();
    openBattleMenu();
  } else startGame();
}
byId('continue-mission').onclick = continueMission;
byId('again').onclick = () => { unlockAudio(); startGame(); };
byId('exit').onclick = returnToTitle;
function playMission() {
  unlockAudio();
  requestLandscape();
  if (selectedMission !== meadow) startGame();
  else openBattleMenu();
}
byId('play').onclick = playMission;
byId('restart').onclick = () => {
  options.close();
  startGame(battle.zombieCount);
};
byId('back').onclick = returnToTitle;
const windButton = byId('wind-test');
windButton.onclick = async () => {
  unlockAudio();
  windButton.disabled = true;
  try {
    windButton.textContent = 'Wind · ' + await cycleWind();
  } catch (error) {
    notice('Could not load wind recording');
    console.warn(error);
  } finally {
    windButton.disabled = false;
  }
};
byId('zoom').onclick = () => {
  resetBoardInput();
  director.reset();
  field.zoomLevel = (field.zoomLevel + 1) % zoomLevels.length;
  field.reframe(battle);
  zoomLabel();
  refresh();
  if (canAct() && !battle.forecast) notice('Drag to pan the map');
  canvas.focus({ preventScroll: true });
};
primary.onclick = () => { unlockAudio(); confirm(); };
secondary.onclick = cancel;

function pinchGeometry() {
  const [a, b] = boardPointers.values();
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.max(16, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}

canvas.addEventListener?.('wheel', event => {
  if (!battle || arrival || !result.hidden || !missionBanner.hidden || options.open || portraitPhone.matches || event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  const level = Math.max(0, Math.min(zoomLevels.length - 1, field.zoomLevel - Math.sign(event.deltaY)));
  if (level === field.zoomLevel) return;
  field.zoomAt(level, battle, { x: event.clientX, y: event.clientY });
  director.reset();
  zoomLabel();
  positionTags();
}, { passive: false });

canvas.onpointerdown = event => {
  if (!canAct() || event.button !== 0) return;
  unlockAudio();
  if (boardPointers.size && (event.pointerType !== 'touch' ||
      [...boardPointers.values()].some(point => point.type !== 'touch'))) return;
  if (boardPointers.size >= 2 || (!boardPointers.size && !event.isPrimary)) return;
  director.reset();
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
    field.hover = field.hit(event.clientX, event.clientY, battle.living.filter(u => u.enemy), battle);
  }
};
function finishPointer(event, cancelled = false) {
  if (!boardPointers.delete(event.pointerId)) return;
  // Once a pinch ends, ignore the remaining finger until it is lifted.
  if (pinch) pinch = null;
  if (press?.id === event.pointerId) {
    const tapped = !cancelled && !press.dragged;
    press = null;
    if (tapped && canAct()) choose(field.hit(event.clientX, event.clientY, battle.living.filter(u => u.enemy), battle));
  }
  canvas.style.cursor = 'grab';
}
canvas.onpointerup = event => finishPointer(event);
canvas.onpointercancel = event => finishPointer(event, true);
canvas.onlostpointercapture = event => finishPointer(event, true);
canvas.onpointerleave = () => { field.hover = null; };

document.addEventListener('keydown', event => {
  if (portraitPhone.matches) return;
  if (battle || event.key === 'Enter' || event.key === ' ') unlockAudio();
  if (!missionBanner.hidden) return;
  if (arrival) {
    if (['Escape','Enter',' '].includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) {
        playUI('confirm');
        if (arrival && event.key === 'Escape') finishArrival();
        else advanceDialogue();
      }
    }
    return;
  }
  if (result.hidden && saveMenu.handleKey(event)) {
    if (event.defaultPrevented && !event.repeat) playUI('confirm');
    return;
  }
  if (event.target.tagName === 'BUTTON' && ['Enter',' '].includes(event.key)) return;
  if (!result.hidden) {
    if (event.key === 'Escape') {
      event.preventDefault();
      returnToTitle();
    } else if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      playUI('confirm');
      if (nextMission) continueMission();
      else startGame();
    }
    return;
  }
  if (!battle) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      playUI('cursor');
      changeMission(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Enter' && !event.repeat) { playUI('confirm'); playMission(); }
    return;
  }
  if (!canAct()) return;
  const directions = { ArrowLeft: [-1,0], ArrowUp: [0,-1], ArrowDown: [0,1], ArrowRight: [1,0] };
  const shortcut = event.key.toLowerCase();
  if (['r','d'].includes(shortcut) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (!event.repeat) { playUI('cursor'); openAction(shortcut === 'r' ? 'rest' : 'defense'); }
    return;
  }
  if (battle.path && ['1','2','3'].includes(shortcut)) {
    if (battle.chooseMovement(Number(shortcut))) {
      playUI('cursor');
      refresh();
    }
    return;
  }
  if (battle.opponent && ['q','e'].includes(shortcut)) {
    const options = battle.attackOptions;
    if (options.length) {
      const index = options.findIndex(o=>o.key===battle.attackKey);
      battle.chooseAttack(options[(index+(shortcut==='e'?1:-1)+options.length)%options.length].key);
      playUI('cursor');
      refresh();
    }
    return;
  }
  if (event.key === 'Escape') {
    if (resting || planningDefense || field.cursor != null || battle.target !== null || battle.canUndo) cancel();
    else returnToTitle();
  } else if (event.key.toLowerCase() === 'a') {
    event.preventDefault();
    if (battle.targets.length) playUI('cursor');
    cycle(1);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === ' ') {
      if (battle.forecast || resting || planningDefense) return cancel();
      playUI('confirm');
      field.cursor = null;
      battle.select(null);
      advance();
      refresh();
      return;
    }
    if (field.cursor != null && battle.target === null &&
        !(field.cursor === battle.position && battle.canPickUp)) {
      const unit = battle.living.find(u => u.position === field.cursor);
      return notice(unit ? unit.name + ' · ' + unit.hp + ' HP' : 'No action here');
    }
    playUI('confirm');
    confirm();
  } else if (directions[event.key]) {
    event.preventDefault();
    const [dx,dy] = directions[event.key];
    const origin = battle.tiles[field.cursor ?? battle.plannedEnemy?.position ?? battle.target ?? battle.position];
    const next = battle.tileAt(origin.x + dx, origin.y + dy);
    if (!next) return;
    playUI('cursor');
    clearPanels();
    field.cursor = next.id;
    field.hover = null;
    battle.select(next.id);
    if (battle.target === null) {
      const enemy = battle.living.find(u => u.enemy && u.position === next.id);
      if (enemy) battle.planStrike(enemy);
    }
    director.show(next.id);
    refresh();
  }
});

window.addEventListener('resize', () => {
  resetBoardInput();
  if (battle) {
    director.reset();
    const { panX, panY, h } = field;
    field.resize(battle);
    // Mobile browsers can resize the viewport as the address bar retracts.
    if (field.h === h) field.pan(panX, panY);
    positionTags();
  }
  else intro.reset();
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.08, (now - (previousTime ?? now)) / 1000);
  previousTime = now;
  if (portraitPhone.matches || options.open) return;
  if (!battle) return intro.draw(dt);
  if (arrival) return arrivalFrame(dt);
  if (!missionBanner.hidden) {
    if (director.motion) director.tick(dt, battle, walk);
    field.draw(battle, walk, dt, effect);
    return;
  }
  if (battle.emerging.length) {
    field.emergence = Math.min(1,field.emergence + dt/.75);
    if (field.emergence === 1) {
      battle.emerging = [];
      enemyAction();
      refresh();
    }
  } else if (field.pickup != null) {
    field.pickup += dt / .52;
    if (field.pickup >= 1) {
      field.pickup = null;
      refresh();
    }
  } else if (effect) {
    const previousProgress = effect.progress;
    const timing = effect.timing;
    timing.elapsed += dt;
    effect.progress = Math.max(0, Math.min(1, (timing.elapsed - timing.windup) / timing.duration));
    director.tick(dt, battle, walk);
    if (previousProgress < contact && effect.progress >= contact) {
      if (effect.pendingState) {
        applySnapshot(battle,effect.pendingState);
        effect.pendingState = null;
        showOrder();
        refresh();
      }
      playImpact(effect.attack);
    }
    if (timing.elapsed >= timing.end) finishStrike();
    else if (effect.progress >= contact) {
      const point = field.screenPoint(effect.defense?.counter ? battle.position : effect.impactId, 40);
      damage.hidden = false;
      damage.style.left = Math.max(46, Math.min(canvas.clientWidth - 46, point.x)) + 'px';
      damage.style.top = Math.max(48, point.y - 30 * (effect.progress - .23)) + 'px';
    }

  } else if (walk?.motions) {
    const contacts = [];
    let complete = true;
    for (const [unit,motion] of walk.motions) {
      const before = Math.floor(motion.progress);
      motion.progress = Math.min(motion.steps.length-1,motion.progress+dt*pace.walk);
      for (let i=before+1;i<=motion.progress && i<motion.steps.length;i++) {
        const point = field.positions[motion.steps[i]];
        const x = point.x+field.offsetX-field.canvas.width/2;
        const y = point.y+field.offsetY-field.canvas.height/2;
        contacts.push({tile:battle.tiles[motion.steps[i]], distance:Math.hypot(x,y),
          pan:Math.max(-1,Math.min(1,x/(field.canvas.width/2)))});
      }
      if (motion.progress < motion.steps.length-1) complete = false;
    }
    if (!walk.remote && walk.motions.size === 1) {
      for (const {tile} of contacts) playStep(tile,true);
    } else {
      // Representative audible footsteps with small onset and duration variation.
      const radius = Math.max(field.canvas.width,field.canvas.height)*.8;
      for (const contact of contacts.filter(c=>c.distance<radius).sort((a,b)=>a.distance-b.distance).slice(0,8)) {
        playStep(contact.tile,true,Math.random()*.075,{
          stretch:.85+Math.random()*.3, gain:.45*Math.max(0,1-contact.distance/radius), pan:contact.pan,
          horde:true,
        });
      }
    }
    if (complete) {
      walk = null;
      enemyAction();
      return;
    }
  } else if (walk) {
    const before = Math.floor(walk.progress);
    walk.progress += dt * pace.walk;
    for (let i = before + 1; i <= walk.progress && i < walk.steps.length; i++) {
      playStep(battle.tiles[walk.steps[i]], battle.active.enemy);
    }
    if (walk.progress >= walk.steps.length - 1) {
      const { enemy, key } = walk;
      walk = null;
      battle.updateRoutes();
      if (battle.active.enemy) {
        enemyAction();
        refresh();
        return;
      } else if (enemy && !battle.outcome && battle.targets.includes(enemy)) {
        battle.select(enemy.position);
        if (battle.chooseAttack(key)) strike();
      }
      refresh();
      if (battle.outcome) openBattleMenu(true);
      else if (battle.mission.packId != null && !battle.active.enemy && !battle.hasPack && battle.tiles[battle.position].exit) showMissionBanner(true);
    }
  } else if (battle.active.enemy && !battle.outcome) {
    enemyDelay -= dt;
    if (enemyDelay <= 0) {
      if (pendingAttack) replayAttack();
      else enemyAction();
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
  if (!effect && director.motion) {
    director.tick(dt, battle, walk);
    positionTags();
  }
  field.draw(battle, walk, dt, effect);
  if (result.hidden && !document.hidden) updateVoices(battle, field, walk, dt);
}
intro.reset();
const restart = platform.pendingBattle();
selectMission(missions.find(m => m.id === restart?.missionId) ?? escape);
if (restart) startGame(restart.count);
else saveMenu.autoLoad();
requestAnimationFrame(frame);
