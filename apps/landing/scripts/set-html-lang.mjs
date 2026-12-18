import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

async function walk(dir, out = []) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, out)
    else if (entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

const roots = ['out/es', '.next/server/app/es']
let changed = 0
let seen = 0
for (const root of roots) {
  for (const file of await walk(root)) {
    seen += 1
    const html = await readFile(file, 'utf8')
    const next = html.replace(/<html\b([^>]*?)\blang="en"/, '<html$1lang="es"')
    if (next !== html) {
      await writeFile(file, next)
      changed += 1
    }
  }
}

if (seen === 0) {
  console.error('set-html-lang: no Spanish HTML files were produced')
  process.exit(1)
}
console.log(`set-html-lang: set lang=es on ${changed} of ${seen} Spanish HTML files`)
