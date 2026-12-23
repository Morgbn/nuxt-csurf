import * as csrf from 'uncsrf'
import type { EncryptAlgorithm } from 'uncsrf'
import { getCookie, getRouteRules, setCookie, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import type { ModuleRouteRule } from '../../types'
import { defuReplaceArray } from '../utils'
import { useSecretKey } from './secret'

export function useMergedRuntimeRouteRulesConfig(event: RequestEvent) {
  const routeConfig = getRouteRules(event).csurf as ModuleRouteRule | false | undefined
  const runtimeConfig = useRuntimeConfig().csurf
  const mergedConfig = typeof routeConfig === 'object' && routeConfig ? defuReplaceArray(routeConfig, runtimeConfig) : runtimeConfig
  if (!mergedConfig.cookieKey) throw new Error('[nuxt-csurf] cookieKey is required')
  if (!mergedConfig.headerName) throw new Error('[nuxt-csurf] headerName is required')
  // `disabled` is how the module passes `csurf: false` on Nitro v3
  const disabled = routeConfig === false || routeConfig?.disabled === true || mergedConfig.enabled === false
  // a token created on a page is verified on another route, so its key and algorithm are always the ones of the server
  const { encryptSecret, encryptAlgorithm } = runtimeConfig
  return { ...mergedConfig, encryptSecret, encryptAlgorithm: encryptAlgorithm as EncryptAlgorithm | undefined, disabled, cookieKey: mergedConfig.cookieKey, headerName: mergedConfig.headerName }
}

type CsrfConfig = ReturnType<typeof useMergedRuntimeRouteRulesConfig>

export async function createCsrfToken(event: RequestEvent) {
  const csrfConfig = useMergedRuntimeRouteRulesConfig(event)
  let secret = getCookie(event, csrfConfig.cookieKey)
  if (!secret) {
    secret = csrf.randomSecret()
    if (!csrfConfig.disabled) {
      setCookie(event, csrfConfig.cookieKey, secret, csrfConfig.cookie)
    }
  }
  return await csrf.create(secret, await useSecretKey(csrfConfig, useRuntimeConfig().appSecret), csrfConfig.encryptAlgorithm)
}

export async function verifyCsrfToken(secret: string, token: string, csrfConfig: CsrfConfig) {
  return await csrf.verify(secret, token, await useSecretKey(csrfConfig, useRuntimeConfig().appSecret), csrfConfig.encryptAlgorithm)
}
