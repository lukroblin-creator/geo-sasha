import { app, shell, BrowserWindow, dialog, ipcMain } from 'electron'
import type { OpenDialogOptions } from 'electron'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { getStableUserDataPath } from './userDataPath'

// Keep the storage directory used before productName became "World Atlas".
// Electron otherwise derives userData from the product name and would make
// existing local profiles appear to have vanished after an app update.
app.setPath('userData', getStableUserDataPath(app.getPath('appData')))

const mapTexturePrefixes = {
  'earth-day-mercator': 'earth-day-mercator',
  'earth-night-mercator': 'earth-night-mercator',
  'earth-clouds-mercator': 'earth-clouds-mercator',
  'earth-topography-mercator': 'earth-topography-mercator'
} as const

type MapTextureAssetKey = keyof typeof mapTexturePrefixes

ipcMain.handle('read-map-texture', async (_event, assetKey: unknown): Promise<Uint8Array> => {
  if (typeof assetKey !== 'string' || !Object.hasOwn(mapTexturePrefixes, assetKey)) {
    throw new Error('Texture cartographique inconnue')
  }

  const assetsDirectory = resolve(__dirname, '../renderer/assets')
  const prefix = mapTexturePrefixes[assetKey as MapTextureAssetKey]
  const fileName = (await readdir(assetsDirectory)).find(
    (name) => name === `${prefix}.jpg` || (name.startsWith(`${prefix}-`) && name.endsWith('.jpg'))
  )
  if (!fileName) throw new Error(`Texture cartographique introuvable : ${assetKey}`)

  const bytes = await readFile(join(assetsDirectory, fileName))
  return Uint8Array.from(bytes)
})

ipcMain.handle('open-shortcut-preset', async (event) => {
  const owner = BrowserWindow.fromWebContents(event.sender)
  const options: OpenDialogOptions = {
    title: 'Importer un preset de raccourcis',
    properties: ['openFile'],
    filters: [{ name: 'Preset de raccourcis JSON', extensions: ['json'] }]
  }
  const result = owner
    ? await dialog.showOpenDialog(owner, options)
    : await dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) return { canceled: true as const }
  const filePath = result.filePaths[0]
  const fileInfo = await stat(filePath)
  if (fileInfo.size > 1_000_000) throw new Error('Le fichier de preset dépasse 1 Mo.')
  return { canceled: false as const, content: await readFile(filePath, 'utf8') }
})

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      const url = new URL(details.url)
      if (url.protocol === 'https:') void shell.openExternal(url.toString())
    } catch {
      // Ignore malformed or unsupported external links.
    }
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.worldatlas.desktop')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
