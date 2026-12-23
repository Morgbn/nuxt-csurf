import { defineEventHandler, getQuery } from 'nuxt/server'

export default defineEventHandler(event => ['some', getQuery(event).d, 'data'])
