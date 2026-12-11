import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import PhonePage from './PhonePage'
import ScreenPage from './ScreenPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PhonePage />} />
        <Route path="/screen" element={<ScreenPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
