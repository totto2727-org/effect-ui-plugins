// oxlint-disable-next-line rules/no-effect-subpath-import -- The official Node-only Vite plugin is not exported from effect/ui.
import { plugin } from 'effect/ui/html/HtmlServerVite'
import { defineConfig } from 'vite-plus'

// oxlint-disable-next-line import/no-default-export -- Vite loads this configuration as the default export.
export default defineConfig({
  plugins: [plugin({ entry: '/src/server.ts', serverOutDir: 'dist/server' })],
  build: { outDir: 'dist/client' },
})
