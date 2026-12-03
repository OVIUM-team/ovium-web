// Cliente base para llamar a la API de Ovium.
// La URL base sale de VITE_API_URL (ver .env.example).
const API_URL = import.meta.env.VITE_API_URL

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

// Aviso de sesión vencida: si la API responde 401 a una petición que llevaba un token
// (Authorization: Bearer ...), se llama al manejador con ese token. El login no lo dispara
// porque no manda token: ahí un 401 significa credenciales incorrectas.
let manejadorSesionVencida = null

export function alVencerSesion(manejador) {
  manejadorSesionVencida = manejador
  return () => {
    if (manejadorSesionVencida === manejador) manejadorSesionVencida = null
  }
}

async function request(path, { method = 'GET', body, headers, ...options } = {}) {
  if (!API_URL) {
    throw new Error('Falta VITE_API_URL. Copia .env.example a .env y reinicia npm run dev.')
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    ...options,
  })

  // 204 No Content o cuerpo vacío => null
  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (response.status === 401 && headers?.Authorization?.startsWith('Bearer ')) {
    manejadorSesionVencida?.(headers.Authorization.slice('Bearer '.length))
  }

  if (!response.ok) {
    throw new ApiError(`Error ${response.status} en ${method} ${path}`, response.status, data)
  }
  return data
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
}

export default api
