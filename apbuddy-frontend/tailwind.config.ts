import preset from '@nuxt/ui'

export default {
  presets: [preset],
  content: [
    './components/**/*.{vue,js,ts}',
    './layouts/**/*.{vue,js,ts}',
    './pages/**/*.{vue,js,ts}',
    './app.vue',
    './plugins/**/*.{js,ts}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0077ff',
          dark: '#0057cc'
        }
      }
    }
  },
  plugins: []
}
