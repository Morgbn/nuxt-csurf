import { Buffer } from 'node:buffer'
import { fileURLToPath } from 'node:url'
import { fetch } from '@nuxt/test-utils/e2e'

export const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))

export interface Session {
  cookie: string
  token: string
}

/** Load a page as a browser does, to get the csrf cookie and its token. */
export async function openSession(): Promise<Session> {
  const response = await fetch('/')
  const html = await response.text()
  return {
    cookie: response.headers.getSetCookie()[0]?.split(';')[0] ?? '',
    token: html.match(/<meta name="csrf-token" content="([^"]+)">/)?.[1] ?? ''
  }
}

export function send(path: string, { cookie, token }: Partial<Session> = {}, method = 'POST') {
  const headers: Record<string, string> = {}
  if (cookie) headers.cookie = cookie
  if (token) headers['csrf-token'] = token
  return fetch(path, { method, headers })
}

/** Turn a valid token into one that decrypts to an empty secret, without knowing the encryption key. */
export function forgeEmptySecretToken({ cookie, token }: Session) {
  const secret = cookie.slice(cookie.indexOf('=') + 1)
  const encrypted = Buffer.from(token.split(':')[1]!, 'base64')
  const lastBlock = encrypted.subarray(-16)
  const previousBlock = encrypted.subarray(-32, -16)
  const tail = Buffer.from(secret).subarray(encrypted.length - 16)
  const padding = 16 - tail.length
  const lastPlainBlock = Buffer.concat([tail, Buffer.alloc(padding, padding)])
  // a full block of padding (16 times `16`) is an empty string
  const iv = previousBlock.map((byte, i) => byte ^ lastPlainBlock[i]! ^ 16)
  return `${Buffer.from(iv).toString('base64')}:${lastBlock.toString('base64')}`
}
