import type { RendererPlugin } from 'nuxt/server'
import { createCsrfToken } from './helpers'

export default (({ hooks }) => {
  hooks.hook('render:html', async (html, { event }) => {
    const csrfToken = event.context.csrfToken ?? await createCsrfToken(event)
    html.head.push(`<meta name="csrf-token" content="${csrfToken}">`)
  })
}) satisfies RendererPlugin
