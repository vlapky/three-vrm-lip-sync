import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// AudioWorklet (wlipsync) and getUserMedia require a secure context.
// Plain HTTP is fine on localhost; to test from a phone over LAN use `npm run dev:https`.
export default defineConfig({
  // Relative base so the build works at any path (e.g. GitHub Pages project site).
  base: './',
  plugins: [react(), ...(process.env.HTTPS === '1' ? [basicSsl()] : [])],
  server: {
    allowedHosts: ['.ngrok-free.app'],
    // host: '0.0.0.0',
    // Bind explicitly so both localhost (IPv6 ::1) and LAN IPv4 work.
    // AudioWorklet requires secure context — localhost is exempt, LAN IP is not.
  },
})
