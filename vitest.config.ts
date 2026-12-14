import { configDefaults, defineConfig } from 'vitest/config'

// The archive contains byte-identical copies of old tests and their source.
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, '.source/**'] },
})
