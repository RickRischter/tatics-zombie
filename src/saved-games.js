import { quickKey, listGames, addGame, changeGame, startupSlot } from './core/library.js';
import { canSave, createSave } from './core/save.js';
import { drawMinimap } from './rendering/minimap.js';

const byId = id => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

export function setupSavedGames({ getBattle, field, decode, load, download, pickFile, refreshOptions }) {
  const dialog = byId('games'), list = byId('games-list'), status = byId('game-status');
  const editor = byId('game-editor'), input = byId('game-name');
  const left = byId('games-list').parentElement;
  let selected, raw, action;

  function preview(battle) {
    byId('game-map').textContent = battle ? battle.mission.name : selected ? 'Preview unavailable' : 'No saved games';
    byId('game-preview').hidden = !battle;
    if (battle) {
      drawMinimap(byId('minimap'), battle);
      const humans = battle.living.filter(u => !u.enemy).length;
      const enemies = battle.living.length - humans;
      byId('game-turn').textContent = 'Turn ' + battle.turn + ' · ' + battle.active.name;
      byId('game-count').textContent = humans + ' Survivor' + (humans === 1 ? '' : 's') +
        ' · ' + enemies + ' Zombie' + (enemies === 1 ? '' : 's');
    }
  }

  function select(entry) {
    selected = entry;
    raw = entry && localStorage.getItem(entry.key);
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.key === entry?.key));
    }
    let battle;
    if (raw) {
      try { battle = decode(raw).battle; }
      catch { status.textContent = 'Incompatible save. You can still export the file.'; }
    }
    preview(battle);
    const named = entry && entry.key !== quickKey;
    byId('game-buttons').hidden = !entry;
    byId('load-game').disabled = !battle;
    byId('overwrite-game').hidden = byId('rename-game').hidden = byId('delete-game').hidden = !named;
    byId('overwrite-game').disabled = !battle || !canSave(getBattle());
    byId('rename-game').disabled = !battle;
    byId('game-buttons').parentElement.scrollTop = 0;
  }

  function hint() {
    return canSave(getBattle()) ? 'Select a save to preview it.' :
      'Create or overwrite at the start of a survivor’s turn.';
  }

  function render(key, message) {
    const entries = listGames(localStorage);
    if (localStorage.getItem(quickKey)) entries.push({ key: quickKey, name: 'Quick Save' });
    const active = entries.find(item => item.key === key) ?? entries[0];
    list.replaceChildren();
    status.textContent = message || hint();
    byId('new-save').disabled = !canSave(getBattle());
    for (const entry of entries) {
      const button = document.createElement('button');
      const label = document.createElement('span');
      label.textContent = button.title = entry.name;
      button.dataset.key = entry.key;
      button.append(label);
      if (entry.updated) {
        const date = document.createElement('small');
        date.textContent = dateFormat.format(entry.updated);
        button.append(date);
      }
      button.onclick = () => {
        status.textContent = hint();
        select(entry);
      };
      list.append(button);
    }
    select(active);
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }

  function edit(mode) {
    action = mode;
    if (mode === 'new' || mode === 'overwrite') preview(getBattle());
    const naming = mode === 'new' || mode === 'rename';
    const verb = { new: 'Save', rename: 'Rename', overwrite: 'Overwrite', delete: 'Delete' }[mode];
    byId('game-prompt').textContent = naming ? 'Save name' : verb + ' “' + selected.name + '”?';
    byId('confirm-game').textContent = verb;
    byId('confirm-game').classList.toggle('danger', mode === 'delete');
    input.hidden = input.disabled = !naming;
    input.value = mode === 'new' ? getBattle().mission.name + ' · Turn ' + getBattle().turn : selected.name;
    left.inert = true;
    byId('game-buttons').hidden = true;
    editor.hidden = false;
    status.textContent = mode === 'delete' && startupSlot(localStorage) === selected.key
      ? 'Deleting this save will turn off auto-load.'
      : mode === 'new' || mode === 'overwrite' ? 'Previewing the current turn.' : '';
    if (naming) { input.focus(); input.select(); }
    else byId('cancel-game').focus();
  }
  function finishEdit() {
    left.inert = false;
    editor.hidden = true;
    byId('game-buttons').hidden = !selected;
    action = null;
  }
  function cancelEdit() {
    const trigger = action === 'new' ? 'new-save' : action + '-game';
    finishEdit();
    select(selected);
    status.textContent = hint();
    byId(trigger).focus();
  }
  function changed(key, message) {
    finishEdit();
    refreshOptions();
    render(key, message);
    (list.querySelector('[aria-pressed=true]') || byId('back-games')).focus();
  }
  editor.onsubmit = event => {
    event.preventDefault();
    if (!input.disabled && !input.value.trim()) {
      status.textContent = 'Enter a save name.';
      return;
    }
    let key = selected?.key;
    const mode = action;
    try {
      if (mode === 'new') key = addGame(localStorage, input.value, createSave(getBattle(), field));
      else changeGame(localStorage, key, raw, mode,
        mode === 'overwrite' ? createSave(getBattle(), field) : input.value);
    } catch (error) {
      status.textContent = error.name === 'QuotaExceededError' ? 'Browser storage full.' : error.message;
      return;
    }
    changed(key, { new: 'Saved.', rename: 'Renamed.', delete: 'Deleted.', overwrite: 'Save updated.' }[mode]);
  };
  byId('show-games').onclick = () => {
    dialog.showModal();
    try { render(selected?.key); }
    catch { status.textContent = 'Unable to open browser storage.'; }
  };
  byId('back-games').onclick = () => dialog.close();
  dialog.onclose = finishEdit;
  dialog.oncancel = event => {
    if (action) { event.preventDefault(); cancelEdit(); }
  };
  byId('cancel-game').onclick = cancelEdit;
  byId('new-save').onclick = () => edit('new');
  for (const mode of ['delete', 'overwrite', 'rename']) byId(mode + '-game').onclick = () => edit(mode);
  byId('load-game').onclick = () => load(raw);
  byId('export-save').onclick = () => download(raw, selected.name);
  byId('import-save').onclick = pickFile;

  return {
    importGame(text, filename) {
      try {
        const { battle, camera } = decode(text);
        const name = JSON.parse(text).name;
        const label = (typeof name === 'string' && name.trim()) || filename.replace(/\.json$/i, '').trim() || 'Imported game';
        const key = addGame(localStorage, label.slice(0, 64), createSave(battle, camera));
        changed(key, 'Imported a new copy. Select Load to play.');
      } catch (error) {
        status.textContent = error instanceof SyntaxError ? 'Invalid JSON file.' : error.message;
      }
    },
  };
}
