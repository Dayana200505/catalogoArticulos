import { useEffect, useMemo, useState } from 'react'
import {
  actualizarEstadoPedidoAdmin,
  obtenerPedidosAdmin,
} from '../services/adminService'
import { urlImagen } from '../services/imagenUrl'

const ESTADOS = [
  { id: 'EN_REVISION', titulo: 'En revisión', icono: '◷', clase: 'review' },
  { id: 'ACEPTADO', titulo: 'Aceptado', icono: '✓', clase: 'accepted' },
  { id: 'EMPAQUETADO', titulo: 'Empaquetado', icono: '▣', clase: 'packed' },
  { id: 'ENTREGADO', titulo: 'Entregado', icono: '↗', clase: 'delivered' },
]
const ESTADOS_OPERATIVOS = ESTADOS.map(({ id }) => id)
const TIENDAS = [
  { id: 'FASHION_STORE', nombre: 'Fashion Store' },
  { id: 'CAJITA_STORE', nombre: 'Cajita Store' },
]
const formatoPrecio = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
})
const HORA_DE_CARGA = Date.now()

function OrdersSection({ token, estadoInicial = '' }) {
  const [pedidos, setPedidos] = useState([])
  const [tienda, setTienda] = useState('')
  const [estado, setEstado] = useState(estadoInicial)
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [actualizando, setActualizando] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    let activa = true
    obtenerPedidosAdmin(token, tienda ? { tienda } : {})
      .then((items) => {
        if (activa) {
          setPedidos(items)
          setError('')
        }
      })
      .catch((requestError) => {
        if (activa) setError(requestError.message)
      })
      .finally(() => {
        if (activa) setCargando(false)
      })

    return () => {
      activa = false
    }
  }, [tienda, token])

  const conteos = useMemo(() => {
    const resultado = Object.fromEntries(ESTADOS.map(({ id }) => [id, 0]))
    resultado.TODOS = pedidos.length
    resultado.CANCELADO = 0
    pedidos.forEach((pedido) => {
      resultado[pedido.estado] = (resultado[pedido.estado] || 0) + 1
    })
    return resultado
  }, [pedidos])

  const pedidosVisibles = useMemo(() => pedidos
    .filter((pedido) => {
      const coincideEstado = !estado || pedido.estado === estado
      const texto = `${pedido.id} ${pedido.nombreCliente} ${pedido.telefono}`.toLocaleLowerCase('es-BO')
      return coincideEstado && textSearch(texto, busqueda)
    })
    .sort((primero, segundo) => {
      if (primero.estado === 'EN_REVISION' && segundo.estado === 'EN_REVISION') {
        return new Date(primero.creadoEn) - new Date(segundo.creadoEn)
      }
      if (primero.estado === 'EN_REVISION') return -1
      if (segundo.estado === 'EN_REVISION') return 1
      return new Date(segundo.creadoEn) - new Date(primero.creadoEn)
    }), [busqueda, estado, pedidos])

  async function cambiarEstado(pedido, nuevoEstado, exigirConfirmacion = true) {
    if (pedido.estado === nuevoEstado) return
    const etiqueta = ESTADOS.find(({ id }) => id === nuevoEstado)?.titulo || nuevoEstado
    if (exigirConfirmacion && !window.confirm(`¿Cambiar el pedido #${pedido.id} a «${etiqueta}»?`)) {
      return
    }
    setActualizando(pedido.id)
    setError('')
    setMensaje('')
    try {
      const actualizado = await actualizarEstadoPedidoAdmin(token, pedido.id, nuevoEstado)
      setPedidos((actuales) => actuales.map((item) => item.id === pedido.id ? actualizado : item))
      setMensaje(`Pedido #${pedido.id}: estado actualizado a ${etiqueta}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setActualizando(null)
    }
  }

  const avanzar = (pedido) => {
    const indice = ESTADOS_OPERATIVOS.indexOf(pedido.estado)
    if (indice < 0 || indice >= ESTADOS_OPERATIVOS.length - 1) return
    cambiarEstado(pedido, ESTADOS_OPERATIVOS[indice + 1])
  }

  return (
    <section className="admin-section" aria-labelledby="orders-title">
      <header className="admin-section__heading">
        <p className="admin-eyebrow">VENTAS</p>
        <h2 id="orders-title">Pedidos</h2>
        <p>Revisa, busca y avanza cada pedido hasta la entrega.</p>
      </header>

      <div className="admin-toolbar admin-order-filters">
        <label className="admin-field admin-field--compact">
          Tienda
          <select onChange={(event) => {
            setCargando(true)
            setError('')
            setTienda(event.target.value)
          }} value={tienda}>
            <option value="">Todas las tiendas</option>
            {TIENDAS.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
          </select>
        </label>
        <label className="admin-field admin-field--compact admin-order-search">
          Buscar
          <input
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Nombre, teléfono o número"
            value={busqueda}
          />
        </label>
      </div>

      <div className="admin-order-tabs" role="tablist" aria-label="Filtrar pedidos por estado">
        <button
          aria-selected={!estado}
          className={!estado ? 'admin-order-tab admin-order-tab--active' : 'admin-order-tab'}
          onClick={() => setEstado('')}
          role="tab"
          type="button"
        >Todos <span>{conteos.TODOS}</span></button>
        {ESTADOS.map((opcion) => (
          <button
            aria-selected={estado === opcion.id}
            className={estado === opcion.id ? `admin-order-tab admin-order-tab--${opcion.clase} admin-order-tab--active` : 'admin-order-tab'}
            key={opcion.id}
            onClick={() => setEstado(opcion.id)}
            role="tab"
            type="button"
          >
            {opcion.titulo} <span>{conteos[opcion.id]}</span>
          </button>
        ))}
        {conteos.CANCELADO > 0 && (
          <button
            aria-selected={estado === 'CANCELADO'}
            className={estado === 'CANCELADO' ? 'admin-order-tab admin-order-tab--cancelled admin-order-tab--active' : 'admin-order-tab'}
            onClick={() => setEstado('CANCELADO')}
            role="tab"
            type="button"
          >
            Anulados (histórico) <span>{conteos.CANCELADO}</span>
          </button>
        )}
      </div>

      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {mensaje && <p className="admin-alert admin-alert--success" role="status">{mensaje}</p>}
      {cargando ? (
        <p className="admin-loading" role="status">Cargando pedidos…</p>
      ) : pedidosVisibles.length === 0 ? (
        <p className="admin-empty">
          {pedidos.length === 0 ? 'Todavía no hay pedidos registrados.' : 'No hay pedidos con estos filtros.'}
        </p>
      ) : (
        <div className="admin-orders-list">
          {pedidosVisibles.map((pedido) => {
            const estadoActual = ESTADOS.find(({ id }) => id === pedido.estado)
            const horasEnRevision = (HORA_DE_CARGA - new Date(pedido.creadoEn).getTime()) / 3600000
            const urgente = pedido.estado === 'EN_REVISION' && horasEnRevision >= 24
            const indiceEstado = ESTADOS_OPERATIVOS.indexOf(pedido.estado)
            const siguiente = indiceEstado >= 0 && indiceEstado < ESTADOS_OPERATIVOS.length - 1
              ? ESTADOS_OPERATIVOS[indiceEstado + 1]
              : null
            const siguienteEtiqueta = ESTADOS.find(({ id }) => id === siguiente)?.titulo

            return (
              <article
                className={`admin-order-card${urgente ? ' admin-order-card--urgent' : ''}`}
                key={pedido.id}
              >
                <header className="admin-order-card__header">
                  <div>
                    <div className="admin-order-card__identity">
                      <strong>Pedido #{pedido.id}</strong>
                      <span className={`admin-order-status admin-order-status--${estadoActual?.clase || 'cancelled'}`}>
                        <span aria-hidden="true">{estadoActual?.icono || '×'}</span>
                        {estadoActual?.titulo || 'Cancelado'}
                      </span>
                      {urgente && <span className="admin-order-urgent-label">Pendiente hace más de 24 h</span>}
                    </div>
                    <time dateTime={pedido.creadoEn}>{new Date(pedido.creadoEn).toLocaleString('es-BO')}</time>
                  </div>
                  <span className={`admin-store-pill admin-store-pill--${pedido.tienda === 'CAJITA_STORE' ? 'cajita' : 'fashion'}`}>
                    {pedido.tienda === 'CAJITA_STORE' ? 'Cajita Store' : 'Fashion Store'}
                  </span>
                </header>

                <div className="admin-order-card__customer">
                  <h3>{pedido.nombreCliente}</h3>
                  <a href={`tel:${pedido.telefono}`}>{pedido.telefono}</a>
                  <p>{pedido.direccion}</p>
                </div>

                <div className="admin-order-card__items">
                  {pedido.detalles.map((detalle) => (
                    <div className="admin-order-item" key={detalle.id}>
                      {detalle.imagenProducto
                        ? <img alt="" loading="lazy" src={urlImagen(detalle.imagenProducto)} />
                        : <span className="admin-order-item__placeholder" aria-hidden="true">▧</span>}
                      <span>{detalle.nombreProducto} <small>× {detalle.cantidad}</small></span>
                      <strong>{formatoPrecio.format(detalle.subtotalCentavos / 100)}</strong>
                    </div>
                  ))}
                </div>

                <div className="admin-order-card__total">
                  <span>Total del pedido</span>
                  <strong>{formatoPrecio.format(pedido.totalCentavos / 100)}</strong>
                </div>

                <div className="admin-order-card__status-control">
                  {pedido.estado !== 'CANCELADO' ? (
                    <label className="admin-field">
                      Cambiar estado manualmente
                      <select
                        disabled={actualizando === pedido.id}
                        onChange={(event) => cambiarEstado(pedido, event.target.value)}
                        value={pedido.estado}
                      >
                        {ESTADOS.map(({ id, titulo }) => <option key={id} value={id}>{titulo}</option>)}
                      </select>
                    </label>
                  ) : (
                    <p className="admin-legacy-status">Pedido cancelado histórico. No se puede reabrir.</p>
                  )}
                  {siguiente && (
                    <button
                      className="admin-button admin-button--primary"
                      disabled={actualizando === pedido.id}
                      onClick={() => avanzar(pedido)}
                      type="button"
                    >
                      {actualizando === pedido.id ? 'Actualizando…' : `Avanzar a ${siguienteEtiqueta}`}
                    </button>
                  )}
                  {pedido.enlaceWhatsAppCliente && (
                    <a className="admin-button admin-button--secondary" href={pedido.enlaceWhatsAppCliente} rel="noreferrer" target="_blank">
                      Abrir WhatsApp
                    </a>
                  )}
                </div>

                {pedido.historialEstados?.length > 0 && (
                  <details className="admin-order-history">
                    <summary>Historial de estados ({pedido.historialEstados.length})</summary>
                    <ol>
                      {pedido.historialEstados.map((evento) => (
                        <li key={evento.id}>
                          <span>{evento.estado.replaceAll('_', ' ')}</span>
                          <time dateTime={evento.creadoEn}>{new Date(evento.creadoEn).toLocaleString('es-BO')}</time>
                          {evento.cambiadoPor && <small>{evento.cambiadoPor}</small>}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function textSearch(texto, busqueda) {
  return texto.includes(busqueda.trim().toLocaleLowerCase('es-BO'))
}

export default OrdersSection
