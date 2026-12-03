import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import BuscadorBorregos from '../components/BuscadorBorregos.jsx'
import Formulario from '../components/Formulario.jsx'
import api, { API_URL_EN_USO } from '../api.js'
import { useSesion } from '../sesion/contexto.js'

export default function Login() {
  const navigate = useNavigate()
  const sesionVencida = useLocation().state?.sesionVencida === true
  const { sesion: sesionActual, iniciarSesion } = useSesion()
  const [entro, setEntro] = useState(false) // este login acaba de iniciar sesión
  const [estado, setEstado] = useState(null) // null | 'probando' | 'ok' | 'error'
  const [mensaje, setMensaje] = useState('')

  // Inicio de sesión: POST /auth/login con { username: correo, password } -> { access_token }.
  // Luego GET /auth/session con el token -> { sub, role, ranch_ids }.
  async function entrar({ correo, contrasena }) {
    try {
      const { access_token: token } = await api.post('/auth/login', {
        username: correo,
        password: contrasena,
      })
      const sesion = await api.get('/auth/session', {
        headers: { Authorization: `Bearer ${token}` },
      })
      // `entro` evita que la redirección de abajo gane a la navegación con la bienvenida.
      setEntro(true)
      iniciarSesion({ token, usuario: { id: sesion.sub, rol: sesion.role } })
      // `bienvenida` hace que Layout muestre el saludo una sola vez tras el login.
      navigate('/resumen', { replace: true, state: { bienvenida: true } })
    } catch (error) {
      if (error.name === 'ApiError' && error.status === 401) {
        throw new Error('Correo o contraseña incorrectos.')
      }
      throw new Error(error.message)
    }
  }

  // Llamada de prueba a la API: GET /health
  async function probarConexion() {
    setEstado('probando')
    setMensaje('')
    try {
      await api.get('/health')
      setEstado('ok')
      setMensaje('Conectado a la API')
    } catch (error) {
      setEstado('error')
      // ApiError: la API respondió con error. Otro error: no hubo respuesta (API apagada, URL o CORS).
      setMensaje(
        error.name === 'ApiError'
          ? error.message
          : `No se pudo conectar con la API (${API_URL_EN_USO}). Revisa que esté corriendo y el CORS.`,
      )
    }
  }

  // El login es una sola vez: con sesión iniciada no se vuelve a mostrar.
  if (sesionActual && !entro) return <Navigate to="/resumen" replace />

  return (
    <section>
      <h1>Login</h1>
      {sesionVencida && (
        <p className="estado estado--error" role="alert">
          Tu sesión venció. Inicia sesión de nuevo.
        </p>
      )}
      <Formulario
        campos={[
          { nombre: 'correo', etiqueta: 'Correo', tipo: 'email', requerido: true },
          { nombre: 'contrasena', etiqueta: 'Contraseña', tipo: 'password', requerido: true },
        ]}
        textoBoton="Entrar"
        onSubmit={entrar}
      />
      <hr />
      <button type="button" onClick={probarConexion} disabled={estado === 'probando'}>
        {estado === 'probando' ? 'Probando…' : 'Probar conexión'}
      </button>
      {estado === 'ok' && (
        <p className="estado estado--ok" role="status">
          {mensaje}
        </p>
      )}
      {estado === 'error' && (
        <p className="estado estado--error" role="alert">
          {mensaje}
        </p>
      )}

      <hr />
      <BuscadorBorregos />
    </section>
  )
}
