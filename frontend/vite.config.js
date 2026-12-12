import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

const api = { '/api': 'http://localhost:5055' }

export default defineConfig({
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  server: { port: 9000, strictPort: true, proxy: api },
  preview: { port: 9001, strictPort: true, proxy: api },
})
