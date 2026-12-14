import { cpSync } from 'node:fs'
import assert from 'node:assert/strict'
import { newRun, identify, inventory, saveJSON } from './run-output.mjs'
const run = newRun('v25-controls')
const previews = inventory('previews')
cpSync('previews', run + 'previews', { recursive: true, errorOnExist: true, force: false })
assert.deepEqual(inventory(run + 'previews'), previews)
for (const name of ['tools', 'src', 'tests']) cpSync(name, run + name, { recursive: true })
saveJSON(run + 'controls.json', {
  ...identify(),
  previews,
  tools: inventory('tools'),
  settings: {
    alpine: 'defaults',
    fjord: 'defaults + fjordRide',
    seed: 8347291,
    cameraStudies: 'tools/highlands.mjs',
    previousTiming: 'previews/soak-alpine-v2.5.json',
  },
})
console.log(Object.keys(previews).length, 'verified control files')
