import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

// `npm run dev:https` levanta el dev server con un certificado autofirmado
// para probar la CÁMARA desde el teléfono en la red local (la cámara exige
// HTTPS o localhost). En producción, Vercel/Netlify ya sirven HTTPS.
const conHttps = !!process.env.VITE_DEV_HTTPS

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'MiNegocio POS',
        short_name: 'MiNegocio',
        description: 'Punto de venta e inventario para tu negocio',
        lang: 'es',
        dir: 'ltr',
        theme_color: '#4f46e5',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/index.html',
        // El shell de la app abre sin red; las operaciones (ventas) requieren conexión.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
    ...(conHttps ? [basicSsl()] : []),
  ],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
})
