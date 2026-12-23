import { defineEventHandler } from 'nuxt/server'

export default defineEventHandler((event) => {
  event.context.tokenInMiddleware = !!event.context.csrfToken
})
