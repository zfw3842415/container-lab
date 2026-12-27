import {defineConfig} from 'vite'
import {fileURLToPath,URL} from 'node:url'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {counterSample} from './scripts/counter'
import {inlineDock} from './scripts/dock'

const scratch=fileURLToPath(new URL('./tmp/',import.meta.url)).replaceAll('\\','/')+'**'
export default defineConfig(({mode})=>({
  base:'./',
  optimizeDeps:{entries:['index.html']},
  server:{fs:{deny:['.env','.env.*','*.{crt,pem,key,pfx,pdf}','**/.git/**',scratch,'**/*.local.html']},watch:{ignored:[scratch]}},
  plugins:[react(),tailwind(),counterSample(),inlineDock()],
  resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  build:{
    outDir:mode==='offline'?'tmp/standalone':'dist',
    target:'es2022',assetsInlineLimit:130000,cssCodeSplit:false,
    modulePreload:mode==='offline'?false:{polyfill:false},
    chunkSizeWarningLimit:mode==='offline'?5900:2700,
    rollupOptions:{output:mode==='offline'?{inlineDynamicImports:true}:{
      manualChunks(id:string){
        if(id.includes('pdfjs-dist')||id.includes('.css')||id.includes('.woff'))return
        if(id.includes('/node_modules/yaml/'))return 'yaml'
        if(id.includes('/node_modules/'))return 'ui'
        if(id.includes('/src/content/docker/'))return 'docker'
        if(id.includes('/src/content/compose/'))return 'compose'
        if(id.includes('/src/content/kube/'))return 'kubernetes'
      }
    }}
  }
}))
