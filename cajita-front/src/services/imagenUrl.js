const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
const ORIGEN_API = API_URL.replace(/\/api\/?$/, '')

export function urlImagen(ruta) {
  if (!ruta) return ''
  if (/^https?:\/\//i.test(ruta)) return ruta
  return `${ORIGEN_API}${ruta.startsWith('/') ? '' : '/'}${ruta}`
}
