const releaseOwner = 'winzuxxlauncher'
const releaseRepo = 'sona-desktop'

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
  publish: [{ provider: 'github', owner: releaseOwner, repo: releaseRepo, private: false, releaseType: 'release' }],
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
