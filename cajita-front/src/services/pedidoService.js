const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

async function solicitar(ruta, opciones = {}) {
  const respuesta = await fetch(`${API_URL}${ruta}`, opciones)
  const resultado = await respuesta.json().catch(() => ({}))

  if (!respuesta.ok) {
    throw new Error(resultado.error || 'No se pudo completar la solicitud')
  }

  return resultado
}

export function crearPedido(datos, claveIdempotencia) {
  return solicitar('/pedidos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...datos, claveIdempotencia }),
  })
}

export function obtenerCotizacionCompra(productos, { tienda, signal } = {}) {
  return solicitar('/pedidos/cotizacion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productos, tienda }),
    signal,
  })
}

export function obtenerPedidos(token) {
  return solicitar('/pedidos', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function actualizarEstadoPedido(id, estado, token) {
  return solicitar(`/pedidos/${id}/estado`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ estado }),
  })
}
