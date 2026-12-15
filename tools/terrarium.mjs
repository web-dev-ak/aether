// Source and redistribution details in public/notices/terrain.txt.
// Rebuild locally, with no user location or map service needed at runtime.
import fs from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const run = promisify(execFile)
const cache = '.source/terrarium'

// Return heights in metres in north-to-south row order at zoom 12.
export async function terrarium(left, top, cols, rows, min, max) {
  await fs.mkdir(cache, { recursive: true })
  const n = cols * 256,
    m = rows * 256
  const height = new Float32Array(n * m)
  const at = (x, y) => height[Math.max(0, Math.min(m - 1, y)) * n + Math.max(0, Math.min(n - 1, x))]
  for (let y = top; y < top + rows; y++) {
    for (let x = left; x < left + cols; x++) {
      const file = cache + '/' + x + '-' + y + '.png'
      try {
        await fs.access(file)
      } catch {
        const url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/' + x + '/' + y + '.png'
        await run('curl', ['-fsSL', '--max-time', '45', '--retry', '3', url, '-o', file + '.part'])
        await fs.rename(file + '.part', file)
      }
      const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      assert.ok(info.width === 256 && info.height === 256 && info.channels === 3)
      for (let i = 0; i < 65536; i++) {
        const h = data.readUInt16BE(i * 3) + data[3 * i + 2] / 256 - 32768
        assert.ok(h > min && h < max, file + ' outside expected elevation range')
        height[((y - top) * 256 + (i >> 8)) * n + (x - left) * 256 + (i % 256)] = h
      }
    }
  }
  return { at, width: n, height: m }
}
