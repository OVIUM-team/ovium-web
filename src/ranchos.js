import api from './api.js'

// Contrato real de la API (ovium-backend):
//   GET /ranchos                       -> [{ id, nombre, domicilio, propietario_id, dias_lactancia }]
//   GET /ranchos/{id}/animales?estado=activo -> [{ id, sexo, ... }]
// La API ya filtra los ranchos según el rol. El nombre del productor y el conteo
// de animales no vienen en /ranchos: el conteo se calcula aquí, y el nombre se usa
// si la API lo llega a incluir como `productor`.
export async function obtenerRanchos(token) {
  const encabezados = { Authorization: `Bearer ${token}` }
  const ranchos = await api.get('/ranchos', { headers: encabezados })

  const conteos = await Promise.allSettled(
    ranchos.map((rancho) =>
      api.get(`/ranchos/${rancho.id}/animales?estado=activo`, { headers: encabezados }),
    ),
  )

  return ranchos.map((rancho, indice) => {
    const conteo = conteos[indice]
    return {
      id: rancho.id,
      nombre: rancho.nombre,
      propietarioId: rancho.propietario_id,
      productor: rancho.productor ?? '—',
      animales: conteo.status === 'fulfilled' ? conteo.value.length : '—',
    }
  })
}

// Filtro de interfaz: el productor solo ve su rancho.
// La regla de seguridad está en la API (ranch_access_filter); esto es solo una capa de UX.
export function ranchosDelUsuario(ranchos, usuario) {
  if (usuario?.rol === 'productor') {
    return ranchos.filter((rancho) => rancho.propietarioId === usuario.id)
  }
  return ranchos
}
