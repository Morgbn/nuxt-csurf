import { createError, defineEventHandler, getCookie, getRequestHeader, useRuntimeConfig } from 'nuxt/server'
import { createCsrfToken, useMergedRuntimeRouteRulesConfig, verifyCsrfToken } from '../helpers'

export default defineEventHandler(async (event) => {
  // already set by the `request` hook on Nitro v3, this covers the servers without one
  if (useRuntimeConfig().csurf.addCsrfTokenToEventCtx && !event.context.csrfToken) {
    event.context.csrfToken = await createCsrfToken(event)
  }

  const csrfConfig = useMergedRuntimeRouteRulesConfig(event)
  if (csrfConfig.disabled) return // csrf protection disabled for this route

  const methodsToProtect = csrfConfig.methodsToProtect ?? []
  if (!methodsToProtect.includes(event.req.method)) return

  const secret = getCookie(event, csrfConfig.cookieKey) ?? ''
  const token = getRequestHeader(event, csrfConfig.headerName) ?? ''
  // verify the incoming csrf token, never against an empty secret as a token matching it can be forged without the key
  if (!secret || !await verifyCsrfToken(secret, token, csrfConfig)) {
    throw createError({
      status: 403,
      statusText: 'CSRF Token Mismatch',
      message: !secret ? 'CSRF Cookie not found' : (!token ? 'CSRF Token not found' : 'CSRF Token invalid')
    })
  }
})
