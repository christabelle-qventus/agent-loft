import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The watch server (scanner/serve.mjs) runs on :8891. The dev server proxies
// /api and /events to it so the UI has one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5178,
    proxy: {
      '/api': 'http://localhost:8891',
      '/events': { target: 'http://localhost:8891', ws: false },
    },
  },
})
