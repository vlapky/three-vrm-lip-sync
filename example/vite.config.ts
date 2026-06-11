import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// AudioWorklet (wlipsync) and getUserMedia require a secure context.
// Plain HTTP is fine on localhost; to test from a phone over LAN use `npm run dev:https`.
export default defineConfig({
  // Relative base so the build works at any path (e.g. GitHub Pages project site).
  base: './',
  plugins: [react(), ...(process.env.HTTPS === '1' ? [basicSsl()] : [])],
  resolve: {
    alias: {
      // Use the library source directly: instant HMR, no prebuild step.
      'three-vrm-lip-sync': fileURLToPath(new URL('../src/index.ts', import.meta.url)),
    },
  },
  server: {
    allowedHosts: ['.ngrok-free.app'],
    host: true,
  },
})
