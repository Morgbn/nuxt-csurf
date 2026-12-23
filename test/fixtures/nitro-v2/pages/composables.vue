<!-- eslint-disable vue/multi-word-component-names -->
<script setup>
import { ref } from 'vue'
import { useCsrf, useCsrfFetch, useLazyCsrfFetch, useNuxtApp, useState } from '#imports'

const { $csrfFetch } = useNuxtApp()

// kept from the server, where the token is only available with `addCsrfTokenToEventCtx`
const serverToken = useState('serverToken', () => useCsrf().csrf ?? 'none')

const result = ref('')
const show = (value) => {
  result.value = JSON.stringify(value)
}

const options = { method: 'POST', immediate: false, watch: false }
const csrfFetch = useCsrfFetch('/api/echo', options)
const lazyCsrfFetch = useLazyCsrfFetch('/api/echo', { ...options, key: 'lazy' })

const send = async (fetcher, options) => {
  result.value = ''
  show(await fetcher('/api/echo', { method: 'POST', ...options }).then(() => 200, error => error.status))
}
const sendWithoutToken = () => send($fetch)
const execute = async ({ execute, status, error }) => {
  result.value = ''
  await execute()
  show(status.value === 'success' ? 200 : error.value?.status)
}
</script>

<template>
  <div>
    <output id="server-token">{{ serverToken }}</output>
    <output id="result">{{ result }}</output>
    <button
      id="use-csrf"
      @click="show(useCsrf())"
    />
    <button
      id="fetch"
      @click="sendWithoutToken()"
    />
    <button
      id="csrf-fetch"
      @click="send($csrfFetch)"
    />
    <button
      id="csrf-fetch-retry"
      @click="send($csrfFetch, { retry: 1 })"
    />
    <button
      id="use-csrf-fetch"
      @click="execute(csrfFetch)"
    />
    <button
      id="use-lazy-csrf-fetch"
      @click="execute(lazyCsrfFetch)"
    />
  </div>
</template>
