// Keep the original quick slot and preference keys for existing installations.
export const quickKey = 'tatics-zombie.quickSave';
export const autoKey = 'tatics-zombie.autoLoadQuickSave';
export const startupKey = 'tatics-zombie.startupSlot';
const prefix = 'tatics-zombie.save.';

export function startupSlot(storage) {
  const key = storage.getItem(startupKey);
  return key?.startsWith(prefix) ? key : quickKey;
}

export function listGames(storage) {
  const entries = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    let data;
    try { data = JSON.parse(storage.getItem(key)); } catch {}
    const name = typeof data?.name === 'string' && data.name.trim() || 'Unnamed save';
    const updated = Date.parse(data?.updatedAt) || 0;
    entries.push({ key, name, updated });
  }
  return entries.sort((a, b) => b.updated - a.updated || a.name.localeCompare(b.name));
}

export function addGame(storage, name, snapshot) {
  // HTTP on a LAN may lack randomUUID even when getRandomValues is available.
  const id = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
  const now = new Date().toISOString();
  storage.setItem(prefix + id, JSON.stringify({
    ...snapshot, id, name: name.trim(), createdAt: now, updatedAt: now,
  }));
  return prefix + id;
}

export function changeGame(storage, key, previous, action, value) {
  if (!key.startsWith(prefix) || !previous || previous !== storage.getItem(key)) {
    throw new Error('Save changed. Select it again.');
  }
  if (action === 'delete') {
    if (startupSlot(storage) === key) {
      storage.setItem(autoKey, 'false');
      storage.removeItem(startupKey);
    }
    storage.removeItem(key);
    return;
  }
  if (action !== 'rename' && action !== 'overwrite') throw new Error('Unknown action.');
  const old = JSON.parse(previous);
  const updatedAt = new Date().toISOString();
  const next = action === 'rename' ? { ...old, name: value.trim() } : {
    ...value, id: old.id, name: old.name, createdAt: old.createdAt,
  };
  storage.setItem(key, JSON.stringify({ ...next, updatedAt }));
}
