import * as csrf from 'uncsrf'
import { createError, defineEventHandler, getCookie, getRequestHeader, useRuntimeConfig } from 'nuxt/server'
import { createCsrfToken, useSecretKey, useMergedRuntimeRouteRulesConfig } from '../helpers'

export default defineEventHandler(async (event) => {
  // the middleware runs on every route, so the token is available to any later handler
  if (useRuntimeConfig().csurf.addCsrfTokenToEventCtx) {
    event.context.csrfToken = await createCsrfToken(event)
  }

  const csrfConfig = useMergedRuntimeRouteRulesConfig(event)
  if (csrfConfig.disabled) return // csrf protection disabled for this route

  const method = event.req.method ?? ''
  const methodsToProtect = csrfConfig.methodsToProtect ?? []
  if (!methodsToProtect.includes(method)) return

  const secret = getCookie(event, csrfConfig.cookieKey) ?? ''
  const token = getRequestHeader(event, csrfConfig.headerName) ?? ''
  // verify the incoming csrf token
  const isValidToken = await csrf.verify(secret, token, await useSecretKey(event, csrfConfig), csrfConfig.encryptAlgorithm)
  if (!isValidToken) {
    throw createError({
      statusCode: 403,
      name: 'EBADCSRFTOKEN',
      statusMessage: 'CSRF Token Mismatch',
      message: !secret ? 'CSRF Cookie not found' : (!token ? 'CSRF Token not found' : 'CSRF Token invalid')
    })
  }
})
