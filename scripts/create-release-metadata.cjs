const { createHash } = require('node:crypto')
const { createReadStream } = require('node:fs')
const { stat, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { version } = require('../package.json')

function sha512Base64(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha512')
    const stream = createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('base64')))
  })
}

async function main() {
  const root = path.resolve(__dirname, '..')
  const fileName = `Sona-Setup-${version}-x64.exe`
  const installerPath = path.join(root, 'release', fileName)
  const blockMapPath = `${installerPath}.blockmap`
  const metadataPath = path.join(root, 'release', 'latest.yml')
  const [{ size }, blockMapStats, sha512] = await Promise.all([
    stat(installerPath),
    stat(blockMapPath),
    sha512Base64(installerPath),
  ])
  const releaseDate = new Date().toISOString()
  const metadata = [
    `version: ${version}`,
    'files:',
    `  - url: ${fileName}`,
    `    sha512: ${sha512}`,
    `    size: ${size}`,
    `    blockMapSize: ${blockMapStats.size}`,
    `path: ${fileName}`,
    `sha512: ${sha512}`,
    `releaseDate: '${releaseDate}'`,
    '',
  ].join('\n')

  await writeFile(metadataPath, metadata)
}

main().catch((error) => {
  console.error('[Sona desktop] Could not create latest.yml:', error.message)
  process.exitCode = 1
})
