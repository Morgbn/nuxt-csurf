import assert from 'node:assert'
import * as csrf from 'uncsrf'
import { importEncryptSecret } from 'uncsrf'
import { getCookie, getRouteRules, setCookie, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import type { ModuleRuntimeConfig } from '../../types'
import { defuReplaceArray } from '../utils'

let secretKey: ReturnType<typeof importEncryptSecret> | undefined
export const useSecretKey = (event: RequestEvent, options: ModuleRuntimeConfig) =>
  secretKey ??= resolveEncryptSecret(event, options).then(encryptSecret => importEncryptSecret(encryptSecret, options.encryptAlgorithm))

const APP_SECRET_MIN_LENGTH = 32

// a key derived from Nuxt's `appSecret` (Nuxt 4.6+) stays the same across builds and instances, unlike the generated one
async function resolveEncryptSecret(event: RequestEvent, options: ModuleRuntimeConfig) {
  if (options.encryptSecret) return options.encryptSecret

  const { appSecret } = useRuntimeConfig()
  if (typeof appSecret !== 'string' || appSecret.length < APP_SECRET_MIN_LENGTH) {
    if (appSecret) {
      console.warn(`[nuxt-csurf] \`appSecret\` is ignored: it must be a string of at least ${APP_SECRET_MIN_LENGTH} characters. Using the key generated at build time instead.`)
    }
    return options.generatedEncryptSecret
  }

  // the HKDF parameters of Nuxt's `deriveSecret`, which is not importable on older Nuxt versions
  const encoder = new TextEncoder()
  const key = await globalThis.crypto.subtle.importKey('raw', encoder.encode(appSecret), 'HKDF', false, ['deriveBits'])
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('nuxt'), info: encoder.encode('nuxt-csurf:encrypt') },
    key,
    192
  )

  // uncsrf takes the string's bytes as the key, which AES-256 needs to be 32 long
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export function useMergedRuntimeRouteRulesConfig(event: RequestEvent) {
  const routeConfig = getRouteRules(event).csurf
  const runtimeConfig = useRuntimeConfig().csurf
  const mergedConfig = typeof routeConfig === 'object' && routeConfig ? defuReplaceArray(routeConfig, runtimeConfig) : runtimeConfig
  assert(mergedConfig.cookieKey, 'cookieKey is required')
  assert(mergedConfig.headerName, 'headerName is required')
  const disabled = routeConfig === false || mergedConfig.enabled === false
  return { ...mergedConfig, disabled, cookieKey: mergedConfig.cookieKey, headerName: mergedConfig.headerName }
}

export async function createCsrfToken(event: RequestEvent) {
  const csrfConfig = useMergedRuntimeRouteRulesConfig(event)
  let secret = getCookie(event, csrfConfig.cookieKey)
  if (!secret) {
    secret = csrf.randomSecret()
    if (!csrfConfig.disabled) {
      setCookie(event, csrfConfig.cookieKey, secret, csrfConfig.cookie)
    }
  }
  return await csrf.create(secret, await useSecretKey(event, csrfConfig), csrfConfig.encryptAlgorithm)
}
