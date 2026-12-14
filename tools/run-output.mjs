import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

// A new directory per invocation, even if two tools start in the same millisecond.
export function newRun(label, parent = process.env.AETHER_RUNS || '.source/runs') {
  if (!/^[a-z0-9-]+$/i.test(label)) throw Error('Invalid run label')
  const folder = resolve(parent)
  mkdirSync(folder, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const path = mkdtempSync(join(folder, stamp + '-' + label + '-'))
  console.log('Capture directory', relative(process.cwd(), path))
  return path + sep
}

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export function inventory(dir) {
  return Object.fromEntries(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) => {
        const name = join(item.parentPath, item.name)
        return [relative(dir, name).replaceAll('\\', '/'), hash(readFileSync(name))]
      })
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

export function identify() {
  const git = (...args) =>
    execFileSync('git', args, { maxBuffer: 16000000, stdio: ['ignore', 'pipe', 'pipe'] })
  return {
    revision: git('rev-parse', 'HEAD').toString().trim(),
    trackedDiff: hash(
      git(
        'diff',
        '--binary',
        'HEAD',
        '--',
        'src',
        'tools',
        'tests',
        'package*.json',
        'index.html',
        'public',
      ),
    ),
    sources: inventory('src'),
    assets: inventory('public'),
    dependencies: hash(readFileSync('package-lock.json')),
    node: process.version,
  }
}
export function saveJSON(file, value) {
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
}
