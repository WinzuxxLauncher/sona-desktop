const { spawnSync } = require('node:child_process')
const { URL } = require('node:url')

function fail(message) {
  console.error(`[Sona desktop] ${message}`)
  process.exit(1)
}

const suppliedUpdateUrl = process.env.SONA_UPDATE_URL?.trim()
if (!suppliedUpdateUrl) {
  fail('Set SONA_UPDATE_URL to the public HTTPS folder that will host each release before building the installer.')
}

let parsedUrl
try {
  parsedUrl = new URL(suppliedUpdateUrl)
} catch {
  fail('SONA_UPDATE_URL must be an absolute HTTPS URL, such as https://updates.example.com/sona/.')
}

if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash) {
  fail('SONA_UPDATE_URL must be an HTTPS directory URL without credentials, query, or fragment.')
}

process.env.SONA_UPDATE_URL = `${parsedUrl.toString().replace(/\/+$/, '')}/`

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: process.platform === 'win32' })
  if (result.error) fail(result.error.message)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('pnpm', ['run', 'build'], { ...process.env, SONA_DESKTOP_BUILD: 'true' })
run(process.execPath, ['scripts/create-desktop-icon.cjs'])
run(process.execPath, ['scripts/create-update-config.cjs'])
run('pnpm', ['exec', 'electron-builder', '--config', 'electron-builder.config.cjs', '--win', 'nsis', '--x64'])
