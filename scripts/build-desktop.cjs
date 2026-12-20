const { spawnSync } = require('node:child_process')

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: process.platform === 'win32' })
  if (result.error) {
    console.error(`[Sona desktop] ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('pnpm', ['run', 'build'], { ...process.env, SONA_DESKTOP_BUILD: 'true' })
run(process.execPath, ['scripts/create-desktop-icon.cjs'])
run(process.execPath, ['scripts/create-update-config.cjs'])

run('pnpm', ['exec', 'electron-builder', '--config', 'electron-builder.config.cjs', '--win', 'nsis', '--x64', '--publish', 'never'])
run(process.execPath, ['scripts/create-release-metadata.cjs'])

if (process.env.GH_TOKEN) {
  run(process.execPath, ['scripts/publish-github-release.cjs'])
}
