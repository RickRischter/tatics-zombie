// Electron loads the same page from disk. GitHub Pages serves it over HTTPS.
export const platform = location.protocol === 'file:'
  ? await import('./platforms/electron/client.js')
  : await import('./platforms/pwa/client.js');
