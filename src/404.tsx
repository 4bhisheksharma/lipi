import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/noto-serif-devanagari'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Lipi"
      headline="Glyph not on the page"
      note="That keystroke did not map to an address on Lipi."
    />
  </StrictMode>,
)
