import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// base relative : fonctionne sous https://<compte>.github.io/forme-app/
export default defineConfig({ base: './', plugins: [react()] })
