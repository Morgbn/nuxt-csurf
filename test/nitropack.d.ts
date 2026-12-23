// The `#imports` generated for Nitro v2 use these internal modules, which pnpm does not make resolvable from the playground.
// Without this, the functions they export are silently typed as `any`.
declare module 'nitropack/runtime/internal/config' {
  export { useRuntimeConfig } from 'nitropack/runtime'
}
declare module 'nitropack/runtime/internal/route-rules' {
  export { getRouteRules } from 'nitropack/runtime'
}
