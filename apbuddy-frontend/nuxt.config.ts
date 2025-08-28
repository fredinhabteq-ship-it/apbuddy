import { defineNuxtConfig } from 'nuxt/config';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },

  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    '@nuxt/icon',
    '@nuxt/image',
    '@nuxt/scripts',
    '@nuxt/test-utils',
    '@nuxtjs/color-mode',
    '@nuxt/ui-pro',
    ['@pinia/nuxt', {
      autoImports: ['defineStore', 'acceptHMRUpdate', 'storeToRefs']
    }],
    'nuxt-file-storage'
  ],

  imports: {
    dirs: ['stores']
  },

  css: ['~/assets/css/main.css'],
  ssr: true, // Important for SEO + Cloud Run
  typescript: {
    strict: false
  },
  runtimeConfig: {
    public: {
      apiBase: 'http://localhost:3000' // override with env variable NUXT_PUBLIC_API_BASE
    }
  },
  
  components: {
    dirs: [
      '~/components',
    ]
  },
  
  vite: {
    build: {
      rollupOptions: {
        external: ['pdfjs-dist/build/pdf.worker.entry'], // Externalize the worker file
      },
    },
  },

  fileStorage: {
    mount: process.env.FILE_STORAGE_PATH || './storage'
  },

  colorMode: {
    preference: 'light', // default value of $colorMode.preference
    fallback: 'light', // fallback value if not system preference found
    hid: 'nuxt-color-mode-script',
    globalName: '__NUXT_COLOR_MODE__',
    componentName: 'ColorScheme',
    classPrefix: '',
    classSuffix: '',
    storage: 'localStorage', // or 'sessionStorage' or 'cookie'
    storageKey: 'nuxt-color-mode'
  }
});