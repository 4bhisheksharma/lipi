import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/noto-serif-devanagari'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Support } from './kit/Support.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Support siteName="Lipi" line="If Lipi helped you write something nice to somebody, that already makes me happy. So does momo." />
  </StrictMode>,
)
