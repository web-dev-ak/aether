import assert from 'node:assert/strict'
import { test } from 'vitest'
import { chromiumLaunchOptions } from './browser-launch.mjs'

test('defaults to the Windows Edge baseline and managed Chromium elsewhere', () => {
  assert.deepEqual(chromiumLaunchOptions({}, {}, 'win32'), { channel: 'msedge' })
  assert.deepEqual(chromiumLaunchOptions({}, {}, 'linux'), {})
  assert.deepEqual(chromiumLaunchOptions({}, {}, 'darwin'), {})
})

test('an executable override does not also request a browser channel', () => {
  const env = { PW_EXECUTABLE_PATH: ' /tmp/browser ', PW_CHANNEL: 'msedge' }
  assert.deepEqual(chromiumLaunchOptions({ headless: true }, env, 'linux'), {
    headless: true,
    executablePath: '/tmp/browser',
  })
  assert.deepEqual(chromiumLaunchOptions({ channel: 'chrome' }, env, 'linux'), { channel: 'chrome' })
  assert.deepEqual(chromiumLaunchOptions({}, { PW_CHANNEL: 'chromium' }, 'linux'), { channel: 'chromium' })
})

test('software WebGL is explicit and replaces competing backend flags', () => {
  const args = ['--use-gl=egl', '--disable-dev-shm-usage', '--ignore-gpu-blocklist']
  assert.deepEqual(chromiumLaunchOptions({ args }, {}, 'linux'), { args })
  assert.deepEqual(chromiumLaunchOptions({ args }, { PW_SOFTWARE_WEBGL: '1' }, 'linux'), {
    args: ['--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
})
