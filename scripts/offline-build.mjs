// Generate an atomic versioned app-shell cache from Vite's actual build output.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const root = 'dist'
async function assets(dir = '') {
  const files = []
  for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await assets(path))
    else if (/\.(html|js|css|woff2?|svg|png|webmanifest)$/.test(path) && path !== 'sw.js') files.push(path)
  }
  return files.sort()
}
const files = await assets()
const template = await readFile('scripts/sw-template.js', 'utf8')
const hash = createHash('sha256').update(template)
for (const file of files) hash.update(file).update(await readFile(join(root, file)))
const version = hash.digest('hex').slice(0, 16)
const entries = ['/', ...files.filter(file => file !== 'index.html').map(file => '/' + file)]
await writeFile(join(root, 'sw.js'), template
  .replace('__PENALTY_CACHE__', JSON.stringify('penalty-shell-' + version))
  .replace('__PENALTY_ASSETS__', JSON.stringify(entries)))
console.log('Offline app shell:', version, entries.length, 'files')
