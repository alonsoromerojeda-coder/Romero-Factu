import type { ApiRomero } from '@shared/api'

declare global {
  interface Window {
    api: ApiRomero
  }
}

export {}
