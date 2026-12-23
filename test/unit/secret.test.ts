import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const decode = (key: unknown) => String(key)

describe('useSecretKey', () => {
  let useSecretKey: typeof import('../../src/runtime/server/secret').useSecretKey

  beforeEach(async () => {
    // the key is cached in the module
    vi.resetModules()
    useSecretKey = (await import('../../src/runtime/server/secret')).useSecretKey
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const generatedEncryptSecret = 'g'.repeat(32)
  const appSecret = 's'.repeat(32)

  it('prefers `encryptSecret`', async () => {
    const encryptSecret = 'e'.repeat(32)
    expect(decode(await useSecretKey({ encryptSecret, generatedEncryptSecret }, appSecret))).toBe(encryptSecret)
  })

  it('derives a stable 32 bytes key from `appSecret`', async () => {
    const key = decode(await useSecretKey({ generatedEncryptSecret }, appSecret))
    expect(key).toHaveLength(32)
    expect([generatedEncryptSecret, appSecret]).not.toContain(key)

    vi.resetModules()
    const { useSecretKey: useSecretKeyOfOtherInstance } = await import('../../src/runtime/server/secret')
    expect(decode(await useSecretKeyOfOtherInstance({ generatedEncryptSecret: 'other' }, appSecret))).toBe(key)
  })

  it('uses the generated key without `appSecret`', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(decode(await useSecretKey({ generatedEncryptSecret }, undefined))).toBe(generatedEncryptSecret)
    expect(warn).not.toHaveBeenCalled()
  })

  it('warns and uses the generated key when `appSecret` is too short', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(decode(await useSecretKey({ generatedEncryptSecret }, 'short'))).toBe(generatedEncryptSecret)
    expect(warn).toHaveBeenCalledOnce()
  })
})
