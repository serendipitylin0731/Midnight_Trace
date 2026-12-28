import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    fs: {
      // Keep the CLI referee's private checkpoint outside the web interface.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/seat-run/**'],
    },
  },
})
