import { defineConfig } from 'vite'
import { resolve } from 'path'
import fs from 'fs'
import path from 'path'

// 检查是否存在 SSL 证书文件
const certPath = path.resolve(__dirname, 'localhost-cert.pem')
const keyPath = path.resolve(__dirname, 'localhost-key.pem')

export default defineConfig({
  root: './',
  base: '/',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: [],
        },
      },
    },
  },
  server: {
    port: 3000,
    host: true,
    open: true,
    cors: true,
    https: {
      // 如果证书文件存在，使用它们；否则使用 Vite 的自签名证书
      key: fs.existsSync(keyPath) ? fs.readFileSync(keyPath) : undefined,
      cert: fs.existsSync(certPath) ? fs.readFileSync(certPath) : undefined,
    },
  },
  preview: {
    port: 4173,
    host: true,
    open: true,
    https: {
      key: fs.existsSync(keyPath) ? fs.readFileSync(keyPath) : undefined,
      cert: fs.existsSync(certPath) ? fs.readFileSync(certPath) : undefined,
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  css: {
    devSourcemap: true,
  },
  optimizeDeps: {
    include: [],
  },
})