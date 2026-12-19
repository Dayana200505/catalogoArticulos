import { useEffect, useState } from 'react'
import { obtenerResumenAdmin } from '../services/adminService'

const ESTADOS = [
  { id: 'EN_REVISION', titulo: 'En revisión', icono: '◷', clase: 'review' },
  { id: 'ACEPTADO', titulo: 'Aceptado', icono: '✓', clase: 'accepted' },
  { id: 'EMPAQUETADO', titulo: 'Empaquetado', icono: '▣', clase: 'packed' },
  { id: 'ENTREGADO', titulo: 'Entregado', icono: '↗', clase: 'delivered' },
]

function DashboardSection({ token, onVerPedidos }) {
  const [resumen, setResumen] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    obtenerResumenAdmin(token)
      .then((resultado) => {
        if (activo) setResumen(resultado)
      })
      .catch((requestError) => {
        if (activo) setError(requestError.message)
      })
    return () => {
      activo = false
    }
  }, [token])

  if (error) {
    return <p className="admin-alert admin-alert--error" role="alert">{error}</p>
  }
  if (!resumen) {
    return <p className="admin-loading" role="status">Cargando el resumen…</p>
  }

  return (
    <section className="admin-section" aria-labelledby="dashboard-title">
      <header className="admin-section__heading">
        <p className="admin-eyebrow">VISTA GENERAL</p>
        <h2 id="dashboard-title">Resumen de la tienda</h2>
        <p>Revisa lo pendiente y continúa con las tareas importantes.</p>
      </header>

      <button
        className="admin-action-banner"
        onClick={() => onVerPedidos('EN_REVISION')}
        type="button"
      >
        <span className="admin-action-banner__icon" aria-hidden="true">!</span>
        <span>
          <strong>{resumen.pedidosQueRequierenAccion} pedidos requieren atención</strong>
          <small>Abre los pedidos en revisión para verificar el pago y avanzar el estado.</small>
        </span>
        <span aria-hidden="true">→</span>
      </button>

      <h3 className="admin-subheading">Pedidos por estado</h3>
      <div className="admin-status-cards">
        {ESTADOS.map((estado) => (
          <button
            className={`admin-status-card admin-status-card--${estado.clase}`}
            key={estado.id}
            onClick={() => onVerPedidos(estado.id)}
            type="button"
          >
            <span className="admin-status-card__icon" aria-hidden="true">{estado.icono}</span>
            <span className="admin-status-card__count">{resumen.pedidosPorEstado[estado.id] || 0}</span>
            <span className="admin-status-card__label">{estado.titulo}</span>
          </button>
        ))}
      </div>

      <h3 className="admin-subheading">Productos por tienda</h3>
      <div className="admin-store-counts">
        <article className="admin-store-count admin-store-count--fashion">
          <span className="admin-store-count__mark" aria-hidden="true">F</span>
          <div><h4>Fashion Store</h4><p>Ropa y moda</p></div>
          <strong>{resumen.productosPorTienda.FASHION_STORE}</strong>
        </article>
        <article className="admin-store-count admin-store-count--cajita">
          <span className="admin-store-count__mark" aria-hidden="true">C</span>
          <div><h4>Cajita Store</h4><p>Hogar y tecnología</p></div>
          <strong>{resumen.productosPorTienda.CAJITA_STORE}</strong>
        </article>
      </div>
    </section>
  )
}

export default DashboardSection
