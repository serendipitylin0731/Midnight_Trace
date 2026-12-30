import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { previewGallery } from './scripts/gallery'
import { gameTime } from './scripts/gameTime'
import { liveAi } from './scripts/liveAi'
import { publicAssets } from './scripts/publicAssets'
export default defineConfig(({ mode }) => ({
  plugins: [react(), publicAssets(), previewGallery(), gameTime(), liveAi()],
  build: {
    copyPublicDir: false,
    cssCodeSplit: false,
    rollupOptions: {
      output:
        mode === 'standalone'
          ? { inlineDynamicImports: true }
          : {
              manualChunks(id) {
                if (id.includes('/node_modules/three/')) return 'three'
                if (id.includes('/node_modules/')) return 'runtime'
                if (id.endsWith('/maps/atlas.json')) return 'atlas'
                if (id.endsWith('/maps/networks.json')) return 'networks'
                // Keep the city geometry and illustrations cacheable across HUD updates.
                if (
                  /\/ui\/(City|Atmosphere|Skyline|Landmarks|districts|cityPlan|miniature|layout)\.tsx?$/.test(
                    id,
                  )
                )
                  return 'city'
                // Cache static rule tables separately from the frequently changing interface.
                if (/\/game\/(cards|links|mastery|roles|stories)\.ts$/.test(id)) return 'catalog'
                if (/\/ui\/hub\/(collection|profiles|transmissions|missions|materials)\.ts$/.test(id))
                  return 'catalog'
                if (/\/ui\/hub\/(heroes|calendar|store|training)\.ts$/.test(id)) return 'roster'
                if (id.includes('/src/game/')) return 'rules'
              },
            },
    },
  },
  base: './',
  server: {
    fs: {
      // Keep the CLI referee's private checkpoint outside the web interface.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/seat-run/**', '**/tmp/recon/**'],
    },
  },
}))
