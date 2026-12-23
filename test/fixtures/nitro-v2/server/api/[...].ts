import { defineEventHandler } from 'nuxt/server'

// answers every `/api` path, as only the route rules differ between them
export default defineEventHandler(event => ({ tokenInMiddleware: event.context.tokenInMiddleware }))
