const { app, BrowserWindow, shell, dialog } = require('electron')
const { autoUpdater } = require('electron-updater')
const { spawn } = require('node:child_process')
const net = require('node:net')
const path = require('node:path')
const fs = require('node:fs')

const PRODUCT_NAME = 'Sona'
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000
let mainWindow = null
let serverProcess = null
let updateTimer = null
let updating = false
let localOrigin = ''

app.setName(PRODUCT_NAME)
app.setAppUserModelId('app.sona.desktop')

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function getAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : null
      server.close((error) => error ? reject(error) : resolve(port))
    })
  })
}

async function isServerReady(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

async function waitForServer(port) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (serverProcess?.exitCode !== null && serverProcess?.exitCode !== undefined) {
      throw new Error(`The local Sona server stopped with code ${serverProcess.exitCode}.`)
    }
    if (await isServerReady(port)) return
    await delay(250)
  }
  throw new Error('The local Sona server did not start in time.')
}

async function startLocalServer() {
  if (!app.isPackaged) {
    const port = Number(process.env.SONA_DEV_PORT || 3000)
    await waitForServer(port)
    return `http://localhost:${port}`
  }

  const port = await getAvailablePort()
  const serverDirectory = path.join(process.resourcesPath, 'app')
  const serverFile = path.join(serverDirectory, 'server.js')
  if (!fs.existsSync(serverFile)) {
    throw new Error('The bundled Sona server is missing from this installation.')
  }

  serverProcess = spawn(process.execPath, [serverFile], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      NODE_ENV: 'production',
    },
    stdio: 'ignore',
    windowsHide: true,
  })

  serverProcess.once('error', (error) => console.error('[Sona] Server process error:', error))
  await waitForServer(port)
  return `http://localhost:${port}`
}

function configureAutoUpdates() {
  const updateConfigPath = path.join(process.resourcesPath, 'update-config.json')
  if (!app.isPackaged || !fs.existsSync(updateConfigPath)) return

  try {
    const updateConfig = JSON.parse(fs.readFileSync(updateConfigPath, 'utf8'))
    if (updateConfig.provider !== 'github' || !updateConfig.owner || !updateConfig.repo || updateConfig.private !== false) {
      throw new Error('The public GitHub release feed is not configured.')
    }
    autoUpdater.setFeedURL(updateConfig)
  } catch (error) {
    console.warn('[Sona] Update feed is not configured:', error.message)
    return
  }

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false
  autoUpdater.on('error', (error) => console.warn('[Sona] Update check failed:', error.message))
  autoUpdater.on('update-downloaded', () => {
    if (updating) return
    updating = true
    setTimeout(() => autoUpdater.quitAndInstall(true, true), 800)
  })

  const checkForUpdate = () => {
    void autoUpdater.checkForUpdates().catch((error) => {
      console.warn('[Sona] Update check failed:', error.message)
    })
  }

  checkForUpdate()
  updateTimer = setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
}

function openExternal(url) {
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:') void shell.openExternal(parsed.toString())
  } catch {
    return
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 920,
    minHeight: 680,
    show: false,
    backgroundColor: '#050505',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    let target
    try {
      target = new URL(url)
    } catch {
      event.preventDefault()
      return
    }
    if (target.origin !== new URL(localOrigin).origin) {
      event.preventDefault()
      openExternal(url)
    }
  })
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => { mainWindow = null })
  void mainWindow.loadURL(localOrigin)
}

app.whenReady().then(async () => {
  try {
    localOrigin = await startLocalServer()
    createWindow()
    configureAutoUpdates()
  } catch (error) {
    dialog.showErrorBox(PRODUCT_NAME, error instanceof Error ? error.message : 'Could not start Sona.')
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && localOrigin) createWindow()
})

app.on('before-quit', () => {
  if (updateTimer) clearInterval(updateTimer)
  if (serverProcess && !serverProcess.killed) serverProcess.kill()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
