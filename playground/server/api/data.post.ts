import { defineEventHandler, readBody } from 'nuxt/server'

export default defineEventHandler(async event => ['some', (await readBody<{ d: string }>(event)).d, 'data'])
