/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  // Cloudflare Pages（https://random-type.mahoubin.com/）のルート配信に合わせる
  base: '/',
  test: {
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})
