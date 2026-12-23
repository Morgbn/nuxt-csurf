// CookieSerializeOptions from cookie-es
// can't do "import type { CookieSerializeOptions } from 'cookie-es'"
import type { EncryptAlgorithm } from 'uncsrf'

//  probably due to https://github.com/unjs/unbuild/issues/135
interface CookieSerializeOptions {
  domain?: string | undefined
  encode?(value: string): string
  expires?: Date | undefined
  httpOnly?: boolean | undefined
  maxAge?: number | undefined
  path?: string | undefined
  sameSite?: true | false | 'lax' | 'strict' | 'none' | undefined
  secure?: boolean | undefined
}

export interface ModuleOptions {
  https?: boolean
  cookie?: CookieSerializeOptions
  cookieKey?: string
  methodsToProtect?: Array<string> // the request methods we want CSRF protection for
  encryptSecret?: string // for non serverless runtime
  encryptAlgorithm?: EncryptAlgorithm
  addCsrfTokenToEventCtx?: boolean // to run useCsrfFetch on server
  enabled?: boolean // disabled module server middleware/plugin when `enabled` is set to `false` (you will still have access to `useCsrf`/`useCsrfFetch` client composables)
  headerName?: string
}

export interface ModuleRuntimeConfig extends ModuleOptions {
  generatedEncryptSecret?: string // build-time fallback, used when neither `encryptSecret` nor Nuxt's `appSecret` is set
}

// a `csurf` route rule as rewritten by the module on Nitro v3
export interface ModuleRouteRule extends Partial<ModuleOptions> {
  disabled?: boolean // `true` for `csurf: false`, kept apart from `enabled` so that a rule never overrides the runtime config
}
