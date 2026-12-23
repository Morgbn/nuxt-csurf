import { setup, startServer } from '@nuxt/test-utils/e2e'
import { describe } from 'vitest'
import { testComposables, testCsrfProtection, testRuntimeConfig } from './suite'
import { fixture } from './utils'

describe('nitro v3', async () => {
  await setup({ rootDir: fixture('nitro-v3'), browser: true })

  testCsrfProtection(3)
  testComposables()
  testRuntimeConfig(startServer)
})
