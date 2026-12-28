import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { forApp } from './scripts/app-photos.mjs'

/**
 * `vite build` makes the website. `vite build --mode app` makes the files that
 * go inside the iPhone app: the same source, with __APP__ true. On the website
 * __APP__ is false, so the app's code is dropped from the build.
 */
function app(): Plugin {
  return {
    name: 'obama-eats-app',
    enforce: 'pre',
    // Photos without a clear licence are left out of the app. The rest are WebP there.
    transform(code, id) {
      if (id.split('?')[0].endsWith('/src/data/meals.json')) return { code: JSON.stringify(forApp(JSON.parse(code))), map: null }
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          // Fonts are inside the app, and link previews mean nothing there.
          .replace(/\s*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g, '')
          .replace(/\s*<link rel="(icon|apple-touch-icon)"[^>]*>/g, '')
          .replace(/\s*<meta (?:property="og:|name="twitter:)[^>]*>/g, '')
          // OpenStreetMap asks apps not to send a referrer.
          .replace('<!--head-->', '<meta name="referrer" content="no-referrer" />'),
    },
  }
}

// Web meal pages already contain their citations. SPA visits fetch one year at a time.
function webArchive(): Plugin {
  return {
    name: 'web-archive',
    enforce: 'pre',
    apply: 'build',
    transform(code,id,options) {
      if (options?.ssr || !id.endsWith('/src/data/meals.json')) return
      const meals = JSON.parse(code)
      for (const meal of meals) {
        meal.sources = []
        if (meal.image?.local) meal.image.url = ''
      }
      return {code:JSON.stringify(meals),map:null}
    }
  }
}

export default defineConfig(({ mode, isSsrBuild }) => {
  const isApp = mode === 'app'
  return {
    plugins: [react(), ...(isApp ? [app()] : isSsrBuild ? [] : [webArchive()])],
    define: { __APP__: JSON.stringify(isApp) },
    ...(isApp ? { publicDir: false as const, build: { outDir: 'dist-app', chunkSizeWarningLimit: 1500 } } : {}),
  }
})
