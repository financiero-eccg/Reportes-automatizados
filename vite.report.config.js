import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  plugins: [
    // CRÍTICO: procesar Tailwind v4 correctamente (mismo que vite.config.js)
    tailwindcss(),
    react(),
    viteSingleFile(),
    // Eliminar import de Google Fonts (no disponible desde file://)
    {
      name: 'strip-google-fonts',
      transform(code, id) {
        if (id.endsWith('.css') || id.endsWith('.css?direct')) {
          return {
            code: code.replace(/@import url\(['"]https:\/\/fonts\.googleapis\.com[^)'"]*['"]\)[^;]*;?\s*/g, ''),
            map: null
          }
        }
      }
    },
    // Stub generateStandaloneHTML, vendors y reportTemplate para que no entren al template
    {
      name: 'stub-export-modules',
      resolveId(id) {
        if (
          id.includes('generateStandaloneHTML') ||
          id.includes('vendors') ||
          id.includes('reportTemplate')
        ) {
          return '\0stub-export'
        }
      },
      load(id) {
        if (id === '\0stub-export') {
          return 'export function generateStandaloneHTML(){} export const REACT_JS="" export const REACT_DOM_JS="" export const RECHARTS_JS="" export const PROP_TYPES_JS="" export const REPORT_TEMPLATE=""'
        }
      }
    },
    // Solo remover crossorigin (no type="module" — el código usa import.meta y requiere módulo ES)
    {
      name: 'remove-crossorigin',
      enforce: 'post',
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type === 'asset' && chunk.fileName === 'report.html') {
            chunk.source = chunk.source.replace(/ crossorigin/g, '')
          }
        }
      }
    }
  ],
  build: {
    rollupOptions: {
      input: 'report.html',
    },
    outDir: 'dist-report',
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 100000000,
    cssCodeSplit: false,
    minify: true,
    target: 'es2015',
  },
})
