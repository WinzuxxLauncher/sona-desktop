const { mkdir, readFile, writeFile } = require('node:fs/promises')
const path = require('node:path')
const pngToIco = require('png-to-ico').default

async function main() {
  const root = path.resolve(__dirname, '..')
  const source = path.join(root, 'public', 'sona-cover.png')
  const outputDirectory = path.join(root, 'build')
  await mkdir(outputDirectory, { recursive: true })
  const icon = await pngToIco(await readFile(source))
  await writeFile(path.join(outputDirectory, 'sona.ico'), icon)
}

main().catch((error) => {
  console.error('[Sona desktop] Could not create the Windows icon:', error)
  process.exitCode = 1
})
