import { setup, startServer } from '@nuxt/test-utils/e2e'
import { describe } from 'vitest'
import { testComposables, testCsrfProtection, testRuntimeConfig } from './suite'
import { fixture } from './utils'

describe('nitro v2', async () => {
  await setup({ rootDir: fixture('nitro-v2'), browser: true })

  testCsrfProtection(2)
  testComposables()
  testRuntimeConfig(startServer)
})
