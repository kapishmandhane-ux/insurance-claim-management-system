import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/customers': 'http://127.0.0.1:8000',
      '/agents': 'http://127.0.0.1:8000',
      '/employees': 'http://127.0.0.1:8000',
      '/policies': 'http://127.0.0.1:8000',
      '/claims': 'http://127.0.0.1:8000',
      '/documents': 'http://127.0.0.1:8000',
      '/inspections': 'http://127.0.0.1:8000',
      '/assessments': 'http://127.0.0.1:8000',
      '/investigations': 'http://127.0.0.1:8000',
      '/history': 'http://127.0.0.1:8000',
      '/service-providers': 'http://127.0.0.1:8000',
      '/reports': 'http://127.0.0.1:8000',
      '/auth': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
      '/incidents': 'http://127.0.0.1:8000',
      '/assets': 'http://127.0.0.1:8000',
    }
  },
  build: {
    assetsDir: 'static-app',
  }
})

