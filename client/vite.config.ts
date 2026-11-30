import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Dev-only: Vite proxies browser uploads to the local Python YOLO service.
  server: {
    proxy: {
      '/api/gemini': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/headcount': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
