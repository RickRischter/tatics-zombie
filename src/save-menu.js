import { canSave, createSave, restoreSave } from './core/save.js';
import { zoomLevels } from './rendering/field.js';
import { quickKey as slotKey, autoKey as preferenceKey, startupKey, startupSlot, listGames } from './core/library.js';
import { setupSavedGames } from './saved-games.js';

const byId = id => document.getElementById(id);

export function setupSaveMenu({ getBattle, field, resetInput, resume, notice }) {
  const dialog = byId('options');
  const games = byId('games');
  const startup = byId('startup-slot');
  const controls = byId('controls-dialog');
  const status = byId('save-status');
  const autoLoad = byId('auto-load');
  const file = byId('save-file');
  const decode = text => restoreSave(JSON.parse(text), zoomLevels.length);

  function read(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      status.textContent = 'Cannot write to browser storage.';
      return false;
    }
  }
  const library = setupSavedGames({
    getBattle, field, decode, load, download, pickFile, refreshOptions,
  });

  function refreshOptions() {
    autoLoad.checked = read(preferenceKey) === 'true';
    const quick = document.createElement('option');
    quick.value = slotKey;
    quick.textContent = 'Quick Save';
    startup.replaceChildren(quick);
    try {
      for (const { key, name } of listGames(localStorage)) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = name;
        startup.append(option);
      }
      startup.value = startupSlot(localStorage);
    } catch { status.textContent = 'Cannot read browser storage.'; }
  }
  function open(message) {
    resetInput();
    const battle = getBattle();
    const saved = read(slotKey);
    byId('save').disabled = !canSave(battle);
    byId('load').disabled = !saved;
    byId('slot').textContent = 'Quick save · Empty';
    if (saved) {
      try {
        const { turn, active, mission } = decode(saved).battle;
        byId('slot').textContent = mission.name + ' · Turn ' + turn + ' · ' + active.name;
      } catch {
        byId('slot').textContent = 'Incompatible quick save';
      }
    }
    refreshOptions();
    status.textContent = message || (!battle ? 'Start a battle to save.' :
      canSave(battle) ? 'Quick Save replaces only the quick slot.' :
      'Save at the start of a survivor’s turn, before spending any actions.');
    if (!dialog.open) dialog.showModal();
  }
  function save() {
    const battle = getBattle();
    if (!canSave(battle)) return open();
    if (!write(slotKey, JSON.stringify(createSave(battle, field)))) return open(status.textContent);
    if (dialog.open) open('Quick save updated.');
    else notice('Turn ' + battle.turn + ' saved');
  }
  function load(text, imported = false) {
    if (!text) return open('No save found.');
    let restored;
    try { restored = decode(text); }
    catch (error) {
      return open(error instanceof SyntaxError ? 'Invalid JSON file.' : error.message);
    }
    if (games.open) games.close();
    dialog.close();
    resume(restored);
    notice(imported ? 'Imported · Quick save unchanged' : 'Loaded turn ' + restored.battle.turn);
  }
  function download(saved = read(slotKey), name) {
    if (!saved) return open('Save a turn before exporting.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([saved], { type: 'application/json' }));
    name ??= JSON.parse(saved).missionId ?? 'meadow-ridge';
    link.download = name.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function pickFile() {
    if (!games.open) open('Import loads a battle without replacing your quick save.');
    (games.open ? games : dialog).append(file);
    file.click();
  }
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    const named = games.open;
    const target = named ? byId('game-status') : status;
    if (selected.size > 1024 * 1024) {
      target.textContent = 'File too large.';
      return;
    }
    let text;
    try { text = await selected.text(); }
    catch { target.textContent = 'Cannot read this file.'; return; }
    if (named && games.open) library.importGame(text, selected.name);
    else if (!named && dialog.open && !games.open) load(text, true);
  };
  startup.onchange = () => {
    if (!write(startupKey, startup.value)) refreshOptions();
    else status.textContent = autoLoad.checked ? 'Startup save updated.' : 'Enable auto-load to use this save.';
  };
  autoLoad.onchange = () => {
    if (!write(preferenceKey, String(autoLoad.checked))) autoLoad.checked = !autoLoad.checked;
    else status.textContent = autoLoad.checked ? 'Selected save will load on startup.' : 'Auto-load off.';
  };
  byId('menu').onclick = () => open();
  byId('close-options').onclick = () => dialog.close();
  byId('show-controls').onclick = () => {
    controls.showModal();
    controls.querySelector('.control-list').scrollTop = 0;
  };
  byId('back-options').onclick = () => controls.close();
  byId('save').onclick = save;
  byId('load').onclick = () => load(read(slotKey));

  return {
    handleKey(event) {
      if (controls.open || games.open) return true;
      if (!event.ctrlKey && !event.metaKey && !event.altKey && ['F6', 'F9'].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) {
          if (event.key === 'F6') event.shiftKey ? download() : save();
          else event.shiftKey ? pickFile() : load(read(slotKey));
        }
        return true;
      }
      return dialog.open;
    },
    autoLoad() {
      if (read(preferenceKey) !== 'true') return;
      const key = startupSlot(localStorage);
      const saved = read(key);
      if (saved) load(saved);
      else if (key !== slotKey) open('Startup save missing. Choose another save.');
    },
  };
}
