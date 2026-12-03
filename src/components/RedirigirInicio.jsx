import { Navigate } from 'react-router-dom'
import { useSesion } from '../sesion/contexto.js'

// Con sesión iniciada se va directo a Ranchos; sin ella, al login.
export default function RedirigirInicio() {
  const { sesion } = useSesion()
  return <Navigate to={sesion ? '/ranchos' : '/login'} replace />
}
