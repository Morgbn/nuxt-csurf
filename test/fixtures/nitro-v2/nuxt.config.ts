import { defineNuxtConfig } from 'nuxt/config'
import module from '../../../src/module'

// map the coverage of the build to the sources
const coverage = !!process.env.NODE_V8_COVERAGE

export default defineNuxtConfig({
  modules: [module],
  routeRules: {
    '/api/off/**': { csurf: false },
    '/api/off/protected': { csurf: { methodsToProtect: ['POST'] } },
    '/api/not-enabled': { csurf: { enabled: false } },
    '/api/own-encryption': { csurf: { encryptSecret: 'r'.repeat(32), encryptAlgorithm: 'aes-256-ctr' } }
  },
  sourcemap: { server: coverage, client: coverage },
  experimental: { inlineRouteRules: true },
  nitro: { minify: false },
  csurf: {
    https: false,
    // declared so that the tests can override it at runtime
    enabled: true,
    addCsrfTokenToEventCtx: false
  }
})
