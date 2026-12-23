import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' + HashRouter lets the static build run on GitHub Pages / Cloudflare Pages
export default defineConfig({
  base: './',
  plugins: [react()],
})
