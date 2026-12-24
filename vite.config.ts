import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
// base relative : fonctionne sous https://<compte>.github.io/forme-app/
export default defineConfig({ base: './', plugins: [
  react(),
  // hors ligne : tous les fichiers sont mis en cache ; la mise à jour attend ton accord
  VitePWA({ registerType: 'prompt', manifest: false, workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest}'] } }),
] })
