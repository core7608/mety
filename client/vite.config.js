import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths are required so the built assets load correctly under
  // Electron's file:// protocol (an absolute "/assets/..." path breaks there).
  base: './',
  plugins: [react()],
})
