import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { borrarDatosAntiguosDelNavegador } from './datosRancho.js'
import { SesionProvider } from './sesion/SesionProvider.jsx'

// Los datos del rancho ya viven en la base de datos: se borran las copias viejas de este navegador.
borrarDatosAntiguosDelNavegador()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SesionProvider>
        <App />
      </SesionProvider>
    </BrowserRouter>
  </StrictMode>,
)
