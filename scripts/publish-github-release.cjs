const { spawnSync } = require('node:child_process')
const path = require('node:path')
const { version } = require('../package.json')

const repository = 'WinzuxxLauncher/sona-desktop'
const tag = process.env.GITHUB_REF_NAME
const expectedTag = `v${version}`

function run(args, options = {}) {
  const result = spawnSync('gh', args, {
    stdio: options.silent ? 'ignore' : 'inherit',
    env: process.env,
    shell: false,
  })
  if (result.error) throw result.error
  return result.status ?? 1
}

async function main() {
  if (!process.env.GH_TOKEN) throw new Error('GH_TOKEN is required to publish a GitHub Release.')
  if (tag !== expectedTag) throw new Error(`Expected tag ${expectedTag}; got ${tag || 'none'}.`)

  const releaseExists = run(['release', 'view', tag, '--repo', repository], { silent: true }) === 0
  if (!releaseExists) {
    const createStatus = run([
      'release',
      'create',
      tag,
      '--repo',
      repository,
      '--verify-tag',
      '--title',
      `Sona ${version}`,
      '--notes',
      `Sona ${version} for Windows. The app checks this public release for updates.`,
    ])
    if (createStatus !== 0) throw new Error('Could not create the GitHub Release.')
  }

  const root = path.resolve(__dirname, '..')
  const installer = path.join(root, 'release', `Sona-Setup-${version}-x64.exe`)
  const blockMap = `${installer}.blockmap`
  const metadata = path.join(root, 'release', 'latest.yml')
  const uploadStatus = run([
    'release',
    'upload',
    tag,
    installer,
    blockMap,
    metadata,
    '--repo',
    repository,
    '--clobber',
  ])
  if (uploadStatus !== 0) throw new Error('Could not upload all installer and updater assets.')
}

main().catch((error) => {
  console.error('[Sona desktop] Release publishing failed:', error.message)
  process.exitCode = 1
})
