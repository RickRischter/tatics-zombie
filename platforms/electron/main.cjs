const { app, BrowserWindow } = require('electron');
const path = require('node:path');

function openGame() {
  const window = new BrowserWindow({
    width: 1280, height: 800, minWidth: 640, minHeight: 360,
    autoHideMenuBar: true, backgroundColor: '#16132d',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.loadFile(path.join(__dirname, '../../index.html'));
}

app.whenReady().then(() => {
  openGame();
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) openGame();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
