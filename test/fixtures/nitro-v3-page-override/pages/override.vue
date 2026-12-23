<!-- eslint-disable vue/multi-word-component-names -->
<script setup>
import { defineRouteRules } from '#imports'

defineRouteRules({ csurf: { methodsToProtect: ['POST'] } })
</script>

<template>
  <div>override</div>
</template>
