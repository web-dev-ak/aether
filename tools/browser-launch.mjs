import { chromium } from '@playwright/test'

const swiftShaderArgs = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
]

/**
 * Windows preserves the Edge benchmark baseline. Other platforms use Playwright's
 * managed Chromium unless PW_CHANNEL or PW_EXECUTABLE_PATH selects another binary.
 * PW_SOFTWARE_WEBGL=1 is for checks on renderer-less hosts, not performance runs.
 */
export function chromiumLaunchOptions(options = {}, env = process.env, platform = process.platform) {
  const { executablePath, channel, args, ...rest } = options
  const selectedPath = executablePath || (!channel && env.PW_EXECUTABLE_PATH?.trim())
  const selectedChannel = channel || env.PW_CHANNEL?.trim() || (platform === 'win32' ? 'msedge' : undefined)
  const launch = { ...rest }
  if (selectedPath) launch.executablePath = selectedPath
  else if (selectedChannel) launch.channel = selectedChannel

  if (env.PW_SOFTWARE_WEBGL === '1') {
    const overridden = new Set(swiftShaderArgs.map(arg => arg.split('=')[0]))
    launch.args = [
      ...(args ?? []).filter(arg => !overridden.has(arg.split('=')[0])),
      ...swiftShaderArgs,
    ]
  } else if (args !== undefined) launch.args = args
  return launch
}

export function launchChromium(options) {
  return chromium.launch(chromiumLaunchOptions(options))
}
