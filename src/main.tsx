import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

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
