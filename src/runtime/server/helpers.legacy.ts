import assert from 'node:assert'
import type { H3Event } from 'h3'
import type { EncryptAlgorithm } from 'uncsrf'
import type { ModuleRuntimeConfig } from '../../types'
import { defuReplaceArray } from '../utils'
import { useSecretKey as useSharedSecretKey } from './secret'
// Import h3 utilities from `#imports` (Nitro auto-imports) rather than `h3`,
// so they resolve to the same h3 instance Nitro uses to build the event.
// This keeps the module compatible with both h3 v1 and v2.
import { useRuntimeConfig, getRouteRules } from '#imports'

export const useSecretKey = (event: H3Event, options: ModuleRuntimeConfig) =>
  useSharedSecretKey(options, useRuntimeConfig(event).appSecret)

export function useMergedRuntimeRouteRulesConfig(event: H3Event) {
  const routeConfig = getRouteRules(event).csurf
  const runtimeConfig = useRuntimeConfig(event).csurf
  const mergedConfig = typeof routeConfig === 'object' && routeConfig ? defuReplaceArray(routeConfig, runtimeConfig) : runtimeConfig
  assert(mergedConfig.cookieKey, 'cookieKey is required')
  assert(mergedConfig.headerName, 'headerName is required')
  const disabled = routeConfig === false || mergedConfig.enabled === false
  // a token created on a page is verified on another route, so its key and algorithm are always the ones of the server
  const { encryptSecret, encryptAlgorithm } = runtimeConfig
  return { ...mergedConfig, encryptSecret, encryptAlgorithm: encryptAlgorithm as EncryptAlgorithm | undefined, disabled, cookieKey: mergedConfig.cookieKey, headerName: mergedConfig.headerName }
}
