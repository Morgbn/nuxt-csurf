import { randomEncryptSecret } from 'uncsrf'
import { defineNuxtModule, createResolver, addServerHandler, addNitroPlugin, addRendererPlugin, addImports, addPlugin, getNitroVersion, resolveServerVariant } from '@nuxt/kit'
import { defuReplaceArray } from './runtime/utils'
import type { ModuleOptions, ModuleRouteRule, ModuleRuntimeConfig } from './types'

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
    }) as ModuleRuntimeConfig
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
        // Nitro v3 requires a route, while Nitro v2 (or an undetected version, which kit treats as v2) mounts middleware on its route as a literal path prefix
        route: getNitroVersion() === 3 ? '/**' : undefined
      })
      // The plugin must use the same server API as the middleware, or they may read a different config (and so a different key). `addRendererPlugin` prefers `nuxt` even where the middleware runs as `nitro2`.
      if (resolveServerVariant({ nuxt: false, nitro2: true })) {
        addNitroPlugin({ nitro2: resolve('runtime/server/plugin/csrf.legacy') })
      } else {
        addRendererPlugin(resolve('runtime/server/renderer'))
        // Not `addNitroPlugin`, which skips the plugin when Nitro v3 runs through a builder kit does not know, such as `@nuxt/nitro-v3-server`
        if (getNitroVersion() === 3) (nuxt.options.nitro.plugins ||= []).push(resolve('runtime/server/plugin/csrf'))
      }
    }

    if (getNitroVersion() === 3) {
      // Registered once all modules are set up, so it also sees the rules they add in their own `nitro:config` hooks
      nuxt.hook('modules:done', () => {
        nuxt.hook('nitro:config', nitroConfig => keepDisabledRouteRules(nitroConfig.routeRules))
      })
      // The rules of `defineRouteRules` in pages are applied once Nitro is created, which then calls `build:reload` (missing from the Nitro v2 types)
      nuxt.hook('nitro:init', (nitro) => {
        const keepRules = () => keepDisabledRouteRules(nitro.options.routeRules)
        keepRules()
        nitro.hooks.hook('build:reload' as 'rollup:reload', keepRules)
      })
    }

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

/**
 * h3 v2 (Nitro v3) drops a route rule set to `false`, so `csurf: false` never reaches `getRouteRules`.
 * Rewrite it to `{ disabled: true }`.
 * As h3 merges the rules of overlapping routes, the other `csurf` rules then need an explicit `disabled: false`,
 * or a protected route nested in a disabled one would lose its protection.
 * It may run several times on the same rules.
 */
function keepDisabledRouteRules(routeRules: object | undefined) {
  const rules: Array<{ csurf: ModuleRouteRule | false }> = []
  let hasDisabledRule = false
  for (const rule of Object.values(routeRules || {})) {
    if (rule?.csurf == null) continue
    rules.push(rule)
    // a rewritten rule counts even when a page overrides it, as its `disabled: true` is still there and has to be reset
    if (rule.csurf === false || rule.csurf.disabled !== undefined) hasDisabledRule = true
  }
  if (!hasDisabledRule) return

  for (const rule of rules) {
    rule.csurf = isDisabledRule(rule.csurf) ? { disabled: true } : { ...rule.csurf, disabled: false }
  }
}

// `disabled: true` next to other options comes from a page's own `csurf` options merged over a rewritten `csurf: false`, and these options win
function isDisabledRule(csurf: ModuleRouteRule | false) {
  return csurf === false || (csurf.disabled === true && Object.keys(csurf).length === 1)
}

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
