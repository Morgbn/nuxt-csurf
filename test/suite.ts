import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createPage, fetch, $fetch, url, useTestContext } from '@nuxt/test-utils/e2e'
import type { NuxtPage } from '@nuxt/test-utils/e2e'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { saveBrowserCoverage, startBrowserCoverage } from './v8/browser'
import { forgeEmptySecretToken, openSession, send, type Session } from './utils'

/** The behavior expected whatever the Nitro version, to call after `setup`. */
export function testCsrfProtection(nitroMajor: 2 | 3) {
  let session: Session
  beforeAll(async () => {
    session = await openSession()
  })

  it(`runs on nitro v${nitroMajor}`, async () => {
    const outputDir = useTestContext().nuxt!.options.nitro.output!.dir!
    const { versions } = JSON.parse(await readFile(join(outputDir, 'nitro.json'), 'utf8'))
    expect(versions.nitro).toMatch(new RegExp(`^${nitroMajor}\\.`))
  })

  describe('token', () => {
    it('sets one cookie and one meta tag', async () => {
      const response = await fetch('/')
      expect(response.headers.getSetCookie()).toEqual([expect.stringMatching(/^csrf=[^;]+; Path=\/; HttpOnly; SameSite=Strict$/)])
      expect((await response.text()).match(/name="csrf-token"/g)).toHaveLength(1)
    })

    it('keeps the existing cookie', async () => {
      const response = await fetch('/', { headers: { cookie: session.cookie } })
      expect(response.headers.getSetCookie()).toEqual([])
    })
  })

  describe('protected route', () => {
    it('accepts a valid token', async () => {
      expect((await send('/api/echo', session)).status).toBe(200)
    })

    it.each(['POST', 'PUT', 'PATCH'])('rejects %s without a token', async (method) => {
      expect((await send('/api/echo', {}, method)).status).toBe(403)
    })

    it.each(['GET', 'DELETE'])('does not check %s', async (method) => {
      expect((await send('/api/echo', {}, method)).status).toBe(200)
    })

    it('tells why a request is rejected', async () => {
      const reject = async (credentials: Partial<Session>) => {
        const response = await send('/api/echo', credentials)
        return { status: response.status, message: (await response.json()).message }
      }
      expect(await reject({ token: session.token })).toEqual({ status: 403, message: 'CSRF Cookie not found' })
      expect(await reject({ cookie: session.cookie })).toEqual({ status: 403, message: 'CSRF Token not found' })
      expect(await reject({ cookie: session.cookie, token: 'bad:token' })).toEqual({ status: 403, message: 'CSRF Token invalid' })
    })

    it('rejects the token of another session', async () => {
      const other = await openSession()
      expect((await send('/api/echo', { cookie: session.cookie, token: other.token })).status).toBe(403)
    })

    it('rejects a token forged for an empty secret', async () => {
      const token = forgeEmptySecretToken(session)
      expect((await send('/api/echo', { token })).status).toBe(403)
      expect((await send('/api/echo', { cookie: 'csrf=', token })).status).toBe(403)
    })
  })

  describe('route rules', () => {
    it.each(['/api/off', '/api/not-enabled', '/page-rule'])('does not protect %s', async (path) => {
      expect((await send(path)).status).toBe(200)
    })

    it('protects a route nested in a disabled one', async () => {
      expect((await send('/api/off/protected')).status).toBe(403)
      expect((await send('/api/off/protected', session)).status).toBe(200)
    })

    it('ignores the encryption options of a route', async () => {
      expect((await send('/api/own-encryption', session)).status).toBe(200)
      expect((await send('/api/own-encryption')).status).toBe(403)
    })

    it('does not set the cookie on a disabled page', async () => {
      expect((await fetch('/page-rule')).headers.getSetCookie()).toEqual([])
    })
  })

  describe('event context', () => {
    it('has no token by default', async () => {
      expect(await $fetch('/api/echo')).toEqual({ tokenInMiddleware: false })
    })
  })
}

/** The client side, in a real browser. Needs `browser: true` in `setup`. */
export function testComposables() {
  describe('composables', () => {
    let page: NuxtPage
    beforeEach(async () => {
      page = await createPage()
      await startBrowserCoverage(page)
      await page.goto(url('/composables'), { waitUntil: 'hydration' })
    })
    afterEach(async () => {
      await saveBrowserCoverage(page)
      await page.close()
    })

    const click = async (id: string) => {
      await page.click(`#${id}`)
      const result = page.locator('#result:not(:empty)')
      return JSON.parse((await result.textContent())!)
    }

    it('gets the token of the page with `useCsrf`', async () => {
      const token = await page.getAttribute('meta[name="csrf-token"]', 'content')
      expect(token).toBeTruthy()
      expect(await click('use-csrf')).toEqual({ csrf: token, headerName: 'csrf-token' })
    })

    it('is rejected with `$fetch`', async () => {
      expect(await click('fetch')).toBe(403)
    })

    it.each(['csrf-fetch', 'use-csrf-fetch', 'use-lazy-csrf-fetch'])('is accepted with %s', async (id) => {
      const request = page.waitForRequest(request => request.url().endsWith('/api/echo'))
      expect(await click(id)).toBe(200)
      expect((await request).method()).toBe('POST')
    })

    it('sends a single token when a request is retried', async () => {
      await page.route('**/api/echo', route => route.fulfill({ status: 503 }), { times: 1 })
      expect(await click('csrf-fetch-retry')).toBe(200)
    })

    it('has no token on the server by default', async () => {
      expect(await page.textContent('#server-token')).toBe('none')
    })
  })
}

/** The options that can be changed when the server starts, each on the same build. */
export function testRuntimeConfig(startServer: (options: { env: Record<string, string> }) => Promise<void>) {
  it('exposes the token to server middleware with `addCsrfTokenToEventCtx`', async () => {
    await startServer({ env: { NUXT_CSURF_ADD_CSRF_TOKEN_TO_EVENT_CTX: 'true' } })
    expect(await $fetch('/api/echo')).toEqual({ tokenInMiddleware: true })
    expect((await send('/api/echo', await openSession())).status).toBe(200)
    expect((await send('/api/echo')).status).toBe(403)

    // `useCsrf` then has the token on the server too
    const html = await $fetch<string>('/composables')
    const token = html.match(/<meta name="csrf-token" content="([^"]+)">/)?.[1]
    expect(token).toBeTruthy()
    expect(html).toContain(`<output id="server-token">${token}</output>`)
  })

  it('is disabled on every route with `enabled: false`', async () => {
    await startServer({ env: { NUXT_CSURF_ENABLED: 'false' } })
    expect((await send('/api/echo')).status).toBe(200)
    expect((await send('/api/off/protected')).status).toBe(200)
  })

  it('keeps tokens valid across restarts, until the encryption key changes', async () => {
    await startServer({ env: { NUXT_CSURF_ENCRYPT_SECRET: 'a'.repeat(32) } })
    const session = await openSession()
    await startServer({ env: { NUXT_CSURF_ENCRYPT_SECRET: 'a'.repeat(32) } })
    expect((await send('/api/echo', session)).status).toBe(200)
    await startServer({ env: { NUXT_CSURF_ENCRYPT_SECRET: 'b'.repeat(32) } })
    expect((await send('/api/echo', session)).status).toBe(403)
  })
}
