import { post } from './lib/events'
import { restaurants } from './lib/restaurants'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

function start() {
  if (!__APP__) document.addEventListener('click', e => {
    const link = e.target instanceof Element && e.target.closest('a')
    if (link && link.origin === location.origin && restaurants.has(link.pathname)) {
      void post('event', { event: 'restaurant_page', restaurant: link.pathname }).catch(() => {})
    }
  }, true)
  const root = document.getElementById('root')!
  const here = window.location.pathname + window.location.search
  const app = (
    <StrictMode>
      <App url={here} />
    </StrictMode>
  )

  // A prerendered page carries the address it was drawn for. Take it over in
  // place when that is this address; otherwise (a filtered grid, say) draw fresh.
  if (root.dataset.url === here && root.firstElementChild) hydrateRoot(root, app)
  else {
    root.textContent = ''
    createRoot(root).render(app)
  }
}

// The app has a few things to fetch from the phone before it draws.
if (__APP__) void import('./app/boot').then(({ boot }) => boot()).then(start)
else start()

if (!__APP__ && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
