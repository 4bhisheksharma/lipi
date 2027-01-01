import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/noto-serif-devanagari'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'
import { Four, Zero } from './Lost.tsx'
import './lost.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Lipi"
      headline="This page was never written"
      note="Nobody has typed anything at this address yet."
      act="Change the script"
      zero={<Zero />}
      four={<Four />}
    />
  </StrictMode>,
)
