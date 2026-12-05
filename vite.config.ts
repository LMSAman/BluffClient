import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev: Vite on :5173 proxies /api and /hub to Kestrel, so the app stays same-origin like production.
const target = process.env.BLUFF_API ?? 'http://localhost:5080'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target, changeOrigin: true, secure: false },
      '/hub': { target, changeOrigin: true, secure: false, ws: true },
    },
  },
  build: {
    outDir: '../server/Bluff.Server/wwwroot',
    emptyOutDir: true,
  },
})
