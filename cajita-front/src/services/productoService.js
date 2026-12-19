const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

async function obtenerLista(ruta, signal) {
  const respuesta = await fetch(`${API_URL}${ruta}`, { signal })

  if (!respuesta.ok) {
    const resultado = await respuesta.json().catch(() => ({}))
    throw new Error(resultado.error || 'No se pudieron cargar los datos de la tienda')
  }

  return respuesta.json()
}

export function obtenerProductos({ tienda, signal } = {}) {
  return obtenerLista(`/productos?tienda=${encodeURIComponent(tienda || '')}`, signal)
}

export function obtenerCategorias(tienda, { signal } = {}) {
  return obtenerLista(`/categorias?tienda=${encodeURIComponent(tienda || '')}`, signal)
}
