const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export async function obtenerProductos({ signal } = {}) {
  const respuesta = await fetch(`${API_URL}/productos`, { signal })

  if (!respuesta.ok) {
    throw new Error('No se pudieron obtener los productos')
  }

  return respuesta.json()
}
