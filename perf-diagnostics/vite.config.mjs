import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
export default defineConfig({root:path.resolve('app'),base:'./',plugins:[react(),tailwindcss()],resolve:{alias:{'@':path.resolve('app/src')}},build:{outDir:path.resolve('build'),emptyOutDir:true,target:'es2015'}});
