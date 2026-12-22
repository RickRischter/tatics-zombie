// Shared environmental state. Only the wind audio bus feeds the meter.
export const wind = { dbFS: -Infinity, speed: 0, motion: null };

export function configureMotion(m) {
  const keys = ['calmDb', 'fullWindDb', 'responseSeconds', 'treeBendPx', 'sparseTreeBendPx',
    'grassBendPx', 'particleCount', 'particleThreshold', 'particleStartPxPerSec', 'particleSlope', 'particleFadeSeconds','butterflyCount','butterflyWindPxPerSec'];
  const ranges = ['butterflyLifeSeconds', 'butterflySpawnSeconds'];
  if (!ranges.every(key => Array.isArray(m?.[key]) && m[key].length === 2 &&
      m[key].every(Number.isFinite) && m[key][0] > 0 && m[key][1] >= m[key][0]) ||
      !keys.every(k => Number.isFinite(m?.[k])) || m.calmDb >= m.fullWindDb ||
      !Number.isInteger(m.butterflyCount) || m.butterflyCount < 0 || m.butterflyCount > 100 || m.butterflyWindPxPerSec < 0 ||
      m.particleFadeSeconds < 0 || m.responseSeconds < 0 || m.particleThreshold < 0 || m.particleThreshold > 1 ||
      !Number.isInteger(m.particleCount) || m.particleCount < 0 || m.particleCount > 100 ||
      keys.slice(3,6).some(k => m[k] < 0 || m[k] > 64) ||
      m.particleStartPxPerSec < 0 || m.particleSlope < 0) throw new Error('Invalid wind motion settings');
  wind.motion = m;
}

export function measureWind(dbFS, seconds) {
  wind.dbFS = dbFS;
  const m = wind.motion;
  if (!m || dbFS === -Infinity) {
    wind.speed = 0;
    return;
  }
  const target = Math.max(0, Math.min(1, (dbFS - m.calmDb) / (m.fullWindDb - m.calmDb)));
  const blend = m.responseSeconds ? 1 - Math.exp(-seconds / m.responseSeconds) : 1;
  wind.speed += (target - wind.speed) * blend;
}

export function particleSpeed() {
  const m = wind.motion;
  if (!m || wind.speed <= m.particleThreshold) return 0;
  return m.particleStartPxPerSec + m.particleSlope * (wind.speed - m.particleThreshold);
}
