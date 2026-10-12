import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve(__dirname, 'src/shared') }

/** En desarrollo, Vite necesita scripts en línea que la política de seguridad bloquearía. */
function sinPoliticaEnDesarrollo(): Plugin {
  return {
    name: 'sin-politica-en-desarrollo',
    apply: 'serve',
    transformIndexHtml: (html: string) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, '')
  }
}

export default defineConfig({
  main: {
    resolve: { alias }
  },
  preload: {
    resolve: { alias }
  },
  renderer: {
    resolve: { alias },
    plugins: [react(), sinPoliticaEnDesarrollo()]
  }
})
