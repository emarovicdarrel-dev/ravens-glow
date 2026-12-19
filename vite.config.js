import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the built site work on GitHub Pages and inside Capacitor.
export default defineConfig({
  base: './',
  plugins: [react()],
})
