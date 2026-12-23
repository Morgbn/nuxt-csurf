import { defineEventHandler, readBody } from 'nuxt/server'

export default defineEventHandler(async event => ['some', (await readBody(event)).d, 'data'])
