import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages project site: https://arif201501.github.io/hsk-sentinel/
  base: '/hsk-sentinel/',
})
