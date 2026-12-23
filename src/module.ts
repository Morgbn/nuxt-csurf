import { randomEncryptSecret } from 'uncsrf'
import { defineNuxtModule, createResolver, addServerHandler, addRendererPlugin, addImports, addPlugin, getNitroVersion } from '@nuxt/kit'
import { defuReplaceArray } from './runtime/utils'
import type { ModuleOptions, ModuleRuntimeConfig } from './types'

export * from './types'

const defaultOptions: ModuleOptions = {
  https: process.env.NODE_ENV === 'production',
  cookieKey: '',
  cookie: {
    path: '/',
    httpOnly: true,
    sameSite: 'strict'
  },
  headerName: 'csrf-token',
  methodsToProtect: ['POST', 'PUT', 'PATCH']
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-csurf',
    configKey: 'csurf'
  },
  // defaults: …, // don't use defaults (to prevent arrays from being merged)
  setup(options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    options = defuReplaceArray(options, defaultOptions)

    if (!options.cookieKey) {
      options.cookieKey = `${options.https ? '__Host-' : ''}csrf`
    }
    options.cookie = options.cookie || {}
    if (options.cookie.secure === undefined) {
      options.cookie.secure = !!options.https
    }

    // an empty `encryptSecret` keeps the key overridable through `NUXT_CSURF_ENCRYPT_SECRET` at runtime,
    // while the generated one is used only when neither that nor Nuxt's `appSecret` is set
    nuxt.options.runtimeConfig.csurf = defuReplaceArray(nuxt.options.runtimeConfig.csurf, {
      ...options,
      encryptSecret: options.encryptSecret || ''
    })
    if (!nuxt.options.runtimeConfig.csurf.encryptSecret) {
      nuxt.options.runtimeConfig.csurf.generatedEncryptSecret ||= randomEncryptSecret()
    }
    nuxt.options.runtimeConfig.public.csurf = { headerName: nuxt.options.runtimeConfig.csurf.headerName }

    if (options.enabled !== false) {
      addServerHandler({
        handler: {
          nuxt: resolve('runtime/server/middleware/csrf'),
          nitro2: resolve('runtime/server/middleware/csrf.legacy')
        },
        middleware: true,
        // Nitro v3 requires a route, while Nitro v2 mounts middleware on its route as a literal path prefix
        route: getNitroVersion() === 2 ? undefined : '/**'
      })
      addRendererPlugin({
        nuxt: resolve('runtime/server/renderer'),
        nitro2: resolve('runtime/server/plugin/csrf.legacy')
      })
    }

    // h3 v2 (Nitro v3) treats a `false` route rule value as "reset this rule" and drops it
    // (h3/dist/normalize.mjs, mergeRouteRule), so `csurf: false` never reaches `getRouteRules`.
    // Rewrite it to the equivalent `{ enabled: false }`, which both Nitro majors keep.
    nuxt.hook('modules:done', () => {
      for (const routeRules of [nuxt.options.routeRules, nuxt.options.nitro.routeRules]) {
        for (const rule of Object.values(routeRules || {})) {
          if (rule && (rule as { csurf?: unknown }).csurf === false) {
            (rule as { csurf?: unknown }).csurf = { enabled: false }
          }
        }
      }
    })

    // Transpile runtime
    nuxt.options.build.transpile.push(resolve('runtime'))

    addImports(['useCsrf', 'useCsrfFetch', 'useLazyCsrfFetch'].map(key => ({
      name: key,
      as: key,
      from: resolve('runtime/composables')
    })))

    addPlugin(resolve('runtime/plugin'))
  }
})

declare module '@nuxt/schema' {
  interface RuntimeConfig {
    csurf: ModuleRuntimeConfig
  }
  interface PublicRuntimeConfig {
    csurf: Pick<ModuleOptions, 'headerName'>
  }
}

declare module 'nuxt/schema' {
  interface RouteRuleConfigExtensions {
    csurf?: Partial<ModuleOptions> | false
  }
}

declare module 'nitropack' {
  interface NitroRouteConfig {
    csurf?: Partial<ModuleOptions> | false
  }
}
