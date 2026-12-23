import { defineConfig } from 'vitest/config'

// set by c8 (`test:coverage`), as the module runs in the built servers, which the coverage of Vitest does not track
if (process.env.NODE_V8_COVERAGE) {
  const preload = new URL('./test/v8/exit.mjs', import.meta.url).href
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ''} --import=${preload}`.trim()
}

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // each e2e file builds the fixture
    hookTimeout: 120_000,
    testTimeout: 20_000
  }
})
