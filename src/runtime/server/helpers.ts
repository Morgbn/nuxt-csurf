import assert from 'node:assert'
import * as csrf from 'uncsrf'
import { importEncryptSecret } from 'uncsrf'
import { getCookie, getRouteRules, setCookie, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import type { ModuleOptions } from '../../types'
import { defuReplaceArray } from '../utils'

let secretKey: Awaited<ReturnType<typeof importEncryptSecret>>
export const useSecretKey = async (options: ModuleOptions) => secretKey
  ? secretKey
  : (secretKey = await importEncryptSecret(options.encryptSecret, options.encryptAlgorithm))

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
  return await csrf.create(secret, await useSecretKey(csrfConfig), csrfConfig.encryptAlgorithm)
}
