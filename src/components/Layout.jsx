import { useCallback } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAlmacen } from '../almacenLocal.js'
import { almacenAviso, cerrarAviso } from '../contextoRancho.js'
import { useSesion } from '../sesion/contexto.js'
import Bienvenida from './Bienvenida.jsx'
import MotorRecordatorios from './MotorRecordatorios.jsx'
import SelectorRancho from './SelectorRancho.jsx'
import SincronizarDatos from './SincronizarDatos.jsx'

// Barra superior + contenido. Se usa como ruta padre en App.jsx:
// las páginas hijas se pintan donde está <Outlet />.
// Para agregar una sección al menú, añade un elemento a `enlaces`.
const enlaces = [
  { to: '/login', texto: 'Login' },
  { to: '/resumen', texto: 'Resumen' },
  { to: '/ranchos', texto: 'Ranchos' },
  { to: '/animales', texto: 'Animales' },
  { to: '/ovinos/nuevo', texto: 'Registrar ovinos' },
  { to: '/salud', texto: 'Salud' },
  { to: '/chip', texto: 'Leer chip' },
  { to: '/recordatorios', texto: 'Recordatorios' },
  { to: '/ubicacion', texto: 'Ubicación' },
  { to: '/almacenaje', texto: 'Almacenaje' },
]

export default function Layout({ titulo = 'Ovium', children }) {
  const { sesion, cerrarSesion } = useSesion()
  const navigate = useNavigate()
  const { pathname, state } = useLocation()
  const aviso = useAlmacen(almacenAviso)

  // Login manda `bienvenida` en el state de la navegación. Al terminar el saludo se limpia
  // para que no se repita al recargar la página.
  const mostrarBienvenida = Boolean(sesion) && state?.bienvenida === true
  const terminarBienvenida = useCallback(
    () => navigate(pathname, { replace: true, state: null }),
    [navigate, pathname],
  )

  // Con sesión iniciada el login ya no se ofrece: se entra una sola vez.
  const visibles = sesion ? enlaces.filter(({ to }) => to !== '/login') : enlaces

  return (
    <div className="layout">
      {sesion && <MotorRecordatorios />}
      {sesion && <SincronizarDatos />}
      {mostrarBienvenida && <Bienvenida onTermina={terminarBienvenida} />}
      <header className="layout__barra">
        <span className="layout__marca">{titulo}</span>
        <nav className="layout__menu">
          {visibles.map(({ to, texto }) => (
            <NavLink key={to} to={to} className="layout__enlace">
              {texto}
            </NavLink>
          ))}
        </nav>
        {sesion && (
          <div className="layout__sesion">
            <SelectorRancho />
            <button type="button" className="layout__salir" onClick={cerrarSesion}>
              Salir
            </button>
          </div>
        )}
      </header>
      {aviso && (
        <p className="estado estado--error layout__aviso" role="alert">
          {aviso}{' '}
          <button type="button" className="boton-tabla" onClick={cerrarAviso}>
            Cerrar
          </button>
        </p>
      )}
      <main className="layout__contenido">{children ?? <Outlet />}</main>
    </div>
  )
}
