const { mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')

async function main() {
  const config = {
    provider: 'github',
    owner: 'winzuxxlauncher',
    repo: 'sona-desktop',
    private: false,
  }
  const root = path.resolve(__dirname, '..')
  const buildDirectory = path.join(root, 'build')
  await mkdir(buildDirectory, { recursive: true })
  await writeFile(path.join(buildDirectory, 'update-config.json'), `${JSON.stringify(config, null, 2)}\n`)
}

main().catch((error) => {
  console.error('[Sona desktop] Could not create update configuration:', error.message)
  process.exitCode = 1
})
