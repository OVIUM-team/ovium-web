import api from './api.js'

export function obtenerPesajes(token, ranchoId, animalId) {
  return api.get(
    `/ranchos/${ranchoId}/animales/${animalId}/pesajes`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  )
}

