import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css'
import '@fontsource-variable/jetbrains-mono'
import './index.css'

// Stale lazy chunk after a redeploy: reload once instead of a white page.
window.addEventListener('vite:preloadError', () => {
  if (!sessionStorage.getItem('dts.reloaded')) {
    sessionStorage.setItem('dts.reloaded', '1')
    window.location.reload()
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
