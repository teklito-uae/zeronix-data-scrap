import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'
import { copyFileSync } from 'fs'

// Custom plugin to copy manifest and icons
function copyExtensionAssets() {
  return {
    name: 'copy-extension-assets',
    writeBundle() {
      copyFileSync('manifest.json', 'dist/manifest.json')
    }
  }
}

export default defineConfig({
  plugins: [tailwindcss(), react(), copyExtensionAssets()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'index.html'),
        'service-worker': resolve(__dirname, 'src/background/service-worker.ts'),
        'content-maps-scraper': resolve(__dirname, 'src/content/maps-scraper.ts')
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].[hash].js',
        assetFileNames: '[name].[ext]'
      }
    }
  }
})
