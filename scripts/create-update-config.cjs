const { mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')

async function main() {
  const suppliedUrl = process.env.SONA_UPDATE_URL?.trim()
  if (!suppliedUrl) throw new Error('SONA_UPDATE_URL is required to build an auto-updating release.')

  const parsedUrl = new URL(suppliedUrl)
  if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash) {
    throw new Error('SONA_UPDATE_URL must be a public HTTPS directory without credentials, query, or fragment.')
  }

  const url = `${parsedUrl.toString().replace(/\/+$/, '')}/`
  const root = path.resolve(__dirname, '..')
  const buildDirectory = path.join(root, 'build')
  await mkdir(buildDirectory, { recursive: true })
  await writeFile(path.join(buildDirectory, 'update-config.json'), `${JSON.stringify({ url }, null, 2)}\n`)
}

main().catch((error) => {
  console.error('[Sona desktop] Could not create update configuration:', error.message)
  process.exitCode = 1
})
