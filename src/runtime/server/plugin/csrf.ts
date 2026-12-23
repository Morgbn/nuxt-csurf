import type { RequestEvent } from 'nuxt/server'
import { useRuntimeConfig } from 'nuxt/server'
import { createCsrfToken } from '../helpers'

interface NitroApp {
  hooks?: { hook: (name: 'request', handler: (event: RequestEvent) => Promise<void>) => unknown }
}

// Nitro v3 runs the app's own `server/middleware` before the module's, so the token has to be set in the `request` hook to be available there
export default (nitroApp: NitroApp) => {
  if (!useRuntimeConfig().csurf.addCsrfTokenToEventCtx) return
  nitroApp.hooks?.hook('request', async (event) => {
    event.context.csrfToken = await createCsrfToken(event)
  })
}
