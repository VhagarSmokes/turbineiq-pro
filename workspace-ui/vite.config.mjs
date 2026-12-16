import {defineConfig} from 'vite'
export default defineConfig({
 define:{'process.env.NODE_ENV':'"production"'},
 build:{lib:{entry:'src/main.tsx',name:'TurbineFinance',formats:['iife'],fileName:()=> 'finance.js'},emptyOutDir:false,outDir:'../public'}
})
