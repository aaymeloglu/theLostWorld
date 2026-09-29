/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load all env vars (not just VITE_*) so the TypeSafe key can be read here
  // without ever being exposed to the client bundle.
  const env = loadEnv(mode, process.cwd(), '')
  const typesafeKey = env.TYPESAFE_API_KEY

  return {
    plugins: [react()],
    define: {
      // The Jev AI opponent is only reachable through the dev proxy below, so
      // it is enabled exactly when a key is present at dev-server start.
      'import.meta.env.VITE_JEV_ENABLED': JSON.stringify(Boolean(typesafeKey)),
    },
    build: {
      // Hashed build output gets its own folder so it can be cached forever
      // (vercel.json), apart from the unhashed art in public/assets.
      assetsDir: 'static',
      rolldownOptions: {
        output: {
          codeSplitting: {
            // Third-party code (React) changes far less often than the game,
            // so a separate chunk stays cached across deploys and keeps each
            // chunk under Vite's 500 kB warning.
            groups: [{ name: 'vendor', test: /node_modules/ }],
          },
        },
      },
    },
    server: {
      proxy: typesafeKey
        ? {
            // Browser -> /jev/v1/systemone -> https://api.typesafe.ai/v1/systemone
            // The TypeSafe API does not send CORS headers, and the key must not
            // ship in a static bundle, so the dev server injects it here.
            '/jev': {
              target: 'https://api.typesafe.ai',
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/jev/, ''),
              headers: { Authorization: `Bearer ${typesafeKey}` },
            },
          }
        : undefined,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test-setup.ts',
    },
  }
})
