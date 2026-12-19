const updateFeed = process.env.SONA_UPDATE_URL?.trim()

if (!updateFeed) {
  throw new Error('Set SONA_UPDATE_URL to the public HTTPS folder that hosts latest.yml and the installer.')
}

const parsedUpdateFeed = new URL(updateFeed)
if (parsedUpdateFeed.protocol !== 'https:' || parsedUpdateFeed.username || parsedUpdateFeed.password || parsedUpdateFeed.search || parsedUpdateFeed.hash) {
  throw new Error('SONA_UPDATE_URL must be a public HTTPS directory URL without credentials, query, or fragment.')
}

const updateUrl = `${parsedUpdateFeed.toString().replace(/\/+$/, '')}/`

module.exports = {
  appId: 'app.sona.desktop',
  productName: 'Sona',
  artifactName: 'Sona-Setup-${version}-${arch}.${ext}',
  directories: {
    output: 'release',
    buildResources: 'build',
  },
  files: [
    '**/*',
    '!**/.next/**',
    '!**/app/**',
    '!**/components/**',
    '!**/lib/**',
    '!**/public/**',
    '!**/scripts/**',
    '!build/**',
    '!**/*.ts',
    '!**/*.tsx',
    '!**/*.map',
  ],
  extraResources: [
    { from: '.next/standalone', to: 'app' },
    { from: '.next/static', to: 'app/.next/static' },
    { from: 'public', to: 'app/public' },
    { from: 'build/update-config.json', to: 'update-config.json' },
  ],
  asar: true,
  npmRebuild: false,
  publish: [{ provider: 'generic', url: updateUrl }],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'build/sona.ico',
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    deleteAppDataOnUninstall: false,
  },
}
