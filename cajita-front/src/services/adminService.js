import { upload } from '@vercel/blob/client'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

async function solicitar(ruta, { token, ...opciones } = {}) {
  const headers = new Headers(opciones.headers || {})
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers,
  })
  if (respuesta.status === 204) {
    if (!respuesta.ok) {
      throw new Error('No se pudo completar la solicitud')
    }
    return null
  }

  const resultado = await respuesta.json().catch(() => ({}))
  if (!respuesta.ok) {
    throw new Error(resultado.error || 'No se pudo completar la solicitud')
  }
  return resultado
}

function queryString(filtros) {
  const parametros = new URLSearchParams()
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') {
      parametros.set(clave, valor)
    }
  })
  const consulta = parametros.toString()
  return consulta ? `?${consulta}` : ''
}

export function iniciarSesionAdmin(usuario, contraseña) {
  return solicitar('/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario, contraseña }),
  })
}

export function obtenerResumenAdmin(token) {
  return solicitar('/admin/resumen', { token })
}

export function obtenerProductosAdmin(token, filtros = {}) {
  return solicitar(`/admin/productos${queryString(filtros)}`, { token })
}

export function guardarProductoAdmin(token, producto) {
  const editar = Boolean(producto.id)
  const { id, ...datos } = producto
  return solicitar(editar ? `/admin/productos/${id}` : '/admin/productos', {
    token,
    method: editar ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  })
}

export function eliminarProductoAdmin(token, id) {
  return solicitar(`/admin/productos/${id}`, { token, method: 'DELETE' })
}

export function obtenerCategoriasAdmin(token, filtros = {}) {
  return solicitar(`/admin/categorias${queryString(filtros)}`, { token })
}

export function guardarCategoriaAdmin(token, categoria) {
  const editar = Boolean(categoria.id)
  const { id, ...datos } = categoria
  return solicitar(editar ? `/admin/categorias/${id}` : '/admin/categorias', {
    token,
    method: editar ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  })
}

export function eliminarCategoriaAdmin(token, id) {
  return solicitar(`/admin/categorias/${id}`, { token, method: 'DELETE' })
}

export function subirImagenesAdmin(token, archivos) {
  if (import.meta.env.VITE_USE_VERCEL_BLOB_UPLOADS === 'true') {
    return Promise.all(archivos.map(async (archivo) => {
      const resultado = await upload(archivo.name, archivo, {
        access: 'public',
        handleUploadUrl: `${API_URL}/admin/imagenes/blob`,
        headers: { Authorization: `Bearer ${token}` },
      })
      return resultado.url
    })).then((imagenes) => ({ imagenes }))
  }

  const datos = new FormData()
  archivos.forEach((archivo) => datos.append('imagenes', archivo))
  return solicitar('/admin/imagenes', {
    token,
    method: 'POST',
    body: datos,
  })
}

export function obtenerPedidosAdmin(token, filtros = {}) {
  return solicitar(`/admin/pedidos${queryString(filtros)}`, { token })
}

export function actualizarEstadoPedidoAdmin(token, id, estado) {
  return solicitar(`/pedidos/${id}/estado`, {
    token,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado }),
  })
}
