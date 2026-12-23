import { expectTypeOf } from 'vitest'
import type { useFetch, useLazyFetch } from 'nuxt/app'
import { useNuxtApp } from 'nuxt/app'
import type { ModuleOptions } from '../src/types'
import type { useCsrf, useCsrfFetch, useLazyCsrfFetch } from '../src/runtime/composables'

expectTypeOf<typeof useCsrfFetch>().toEqualTypeOf<typeof useFetch>()
expectTypeOf<typeof useLazyCsrfFetch>().toEqualTypeOf<typeof useLazyFetch>()
expectTypeOf<ReturnType<typeof useCsrf>['headerName']>().toEqualTypeOf<string>()
expectTypeOf<ReturnType<typeof useCsrf>['csrf']>().toEqualTypeOf<string | null | undefined>()
expectTypeOf(useNuxtApp().$csrfFetch).toEqualTypeOf<typeof $fetch>()
expectTypeOf<'aes-256-cbc'>().toExtend<NonNullable<ModuleOptions['encryptAlgorithm']>>()
