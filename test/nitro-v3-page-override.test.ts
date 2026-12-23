import { setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { fixture, openSession, send } from './utils'

describe('page overriding the only disabled rule on nitro v3', async () => {
  await setup({ rootDir: fixture('nitro-v3-page-override') })

  it('protects the page', async () => {
    expect((await send('/override')).status).toBe(403)
    expect((await send('/override', await openSession())).status).toBe(200)
  })

  it('uses the options of the page', async () => {
    expect((await send('/override', {}, 'PUT')).status).toBe(200)
  })
})
