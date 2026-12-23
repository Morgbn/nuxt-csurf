import { defineNuxtConfig } from 'nuxt/config'
import module from '../../../src/module'

// Its own app, as the bug it covers only shows when the page overrides the only disabled rule.
export default defineNuxtConfig({
  modules: [module],
  routeRules: {
    '/override': { csurf: false }
  },
  experimental: { inlineRouteRules: true },
  csurf: { https: false }
})
