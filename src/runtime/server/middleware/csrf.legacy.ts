import * as csrf from 'uncsrf'
import { useSecretKey, useMergedRuntimeRouteRulesConfig } from '../helpers.legacy'
import { defineEventHandler, getCookie, getHeader, createError } from '#imports'

export default defineEventHandler(async (event) => {
  const csrfConfig = useMergedRuntimeRouteRulesConfig(event)
  if (csrfConfig.disabled) return // csrf protection disabled for this route

  const method = event.method ?? ''
  const methodsToProtect = csrfConfig.methodsToProtect ?? []
  if (!methodsToProtect.includes(method)) return

  const secret = getCookie(event, csrfConfig.cookieKey) ?? ''
  const token = getHeader(event, csrfConfig.headerName) ?? ''
  // verify the incoming csrf token, never against an empty secret as a token matching it can be forged without the key
  const isValidToken = !!secret && await csrf.verify(secret, token, await useSecretKey(event, csrfConfig), csrfConfig.encryptAlgorithm)
  if (!isValidToken) {
    throw createError({
      statusCode: 403,
      name: 'EBADCSRFTOKEN',
      statusMessage: 'CSRF Token Mismatch',
      message: !secret ? 'CSRF Cookie not found' : (!token ? 'CSRF Token not found' : 'CSRF Token invalid')
    })
  }
})
