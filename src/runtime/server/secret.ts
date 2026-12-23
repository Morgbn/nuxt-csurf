import { importEncryptSecret } from 'uncsrf'
import type { EncryptAlgorithm } from 'uncsrf'
import type { ModuleRuntimeConfig } from '../../types'

// Shared by the portable and the Nitro v2 code, so it must not import `#imports`, `h3` or `nuxt/server`.
// Nuxt reads the imports of these files to decide which server API they need.

// Cache the resolved key and not its promise, as a request may not be able to await a promise created by another one (e.g. on Cloudflare Workers)
let secretKey: Awaited<ReturnType<typeof importEncryptSecret>> | undefined
export const useSecretKey = async (options: ModuleRuntimeConfig, appSecret: unknown) =>
  secretKey ??= await importEncryptSecret(await resolveEncryptSecret(options, appSecret), options.encryptAlgorithm as EncryptAlgorithm | undefined)

const APP_SECRET_MIN_LENGTH = 32

// a key derived from Nuxt's `appSecret` (Nuxt 4.6+) stays the same across builds and instances, unlike the generated one
async function resolveEncryptSecret(options: ModuleRuntimeConfig, appSecret: unknown) {
  if (options.encryptSecret) return options.encryptSecret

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
