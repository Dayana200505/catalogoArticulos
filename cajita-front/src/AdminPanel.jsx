import { useState } from 'react'
import logoImage from './assets/fashion-store-logo.png'
import { actualizarEstadoPedido, obtenerPedidos } from './services/pedidoService'
import './AdminPanel.css'

const formatoPrecio = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
})

const ESTADOS = [
  ['PENDIENTE', 'Pendiente'],
  ['CONFIRMADO', 'Confirmado'],
  ['EN_PREPARACION', 'En preparación'],
  ['ENVIADO', 'Enviado'],
  ['ENTREGADO', 'Entregado'],
  ['CANCELADO', 'Cancelado'],
]

function textoPedido(pedido) {
  return [
    `Pedido #${pedido.id}`,
    `Cliente: ${pedido.nombreCliente}`,
    `Teléfono: ${pedido.telefono}`,
    'Productos:',
    ...pedido.detalles.map((detalle) =>
      `- ${detalle.nombreProducto} | ${detalle.cantidad} × ${formatoPrecio.format(detalle.precioUnitarioCentavos / 100)} | Subtotal: ${formatoPrecio.format(detalle.subtotalCentavos / 100)}`
    ),
    `Subtotal: ${formatoPrecio.format(pedido.subtotalCentavos / 100)}`,
    `Envío: ${formatoPrecio.format(pedido.costoEnvioCentavos / 100)}`,
    `Total: ${formatoPrecio.format(pedido.totalCentavos / 100)}`,
    `Dirección: ${pedido.direccion}`,
    `Pago: ${pedido.metodoPago} · ${pedido.clienteDeclaroPago ? 'declarado por el cliente, pendiente de verificación' : 'pendiente de confirmar'}`,
    `Estado: ${pedido.estado.replaceAll('_', ' ')}`,
    `Fecha: ${new Date(pedido.creadoEn).toLocaleString('es-BO')}`,
  ].join('\n')
}

function AdminPanel() {
  const [token, setToken] = useState('')
  const [pedidos, setPedidos] = useState([])
  const [autenticado, setAutenticado] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [actualizando, setActualizando] = useState(null)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  const iniciarSesion = async (event) => {
    event.preventDefault()
    setCargando(true)
    setError('')
    try {
      const resultado = await obtenerPedidos(token)
      setPedidos(resultado)
      setAutenticado(true)
      setMensaje('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setCargando(false)
    }
  }

  const cambiarEstado = async (pedido, estado) => {
    setActualizando(pedido.id)
    setError('')
    try {
      const actualizado = await actualizarEstadoPedido(pedido.id, estado, token)
      setPedidos((actuales) => actuales.map((item) => item.id === pedido.id ? actualizado : item))
      setMensaje(`Se actualizó el pedido #${pedido.id}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setActualizando(null)
    }
  }

  const copiarPedido = async (pedido) => {
    try {
      await navigator.clipboard.writeText(textoPedido(pedido))
      setMensaje(`Detalle del pedido #${pedido.id} copiado.`)
      setError('')
    } catch (copyError) {
      console.error('No se pudo copiar el detalle del pedido:', copyError)
      setError('No se pudo copiar el pedido. Comprueba los permisos del navegador.')
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a href="/" aria-label="Volver a Fashion Store">
          <img src={logoImage} alt="Fashion Store" />
        </a>
        <div>
          <p className="eyebrow">FASHION STORE</p>
          <h1>Administración de pedidos</h1>
        </div>
        <a className="admin-back-link" href="/">Volver a la tienda</a>
      </header>

      {!autenticado ? (
        <form className="admin-login" onSubmit={iniciarSesion}>
          <h2>Acceso para el vendedor</h2>
          <p>Ingresa el token administrativo configurado en el backend.</p>
          <label>
            Token administrativo
            <input
              autoComplete="current-password"
              onChange={(event) => setToken(event.target.value)}
              required
              type="password"
              value={token}
            />
          </label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="button button--dark" disabled={cargando || !token.trim()} type="submit">
            {cargando ? 'Verificando…' : 'Abrir panel'}
          </button>
        </form>
      ) : (
        <section className="admin-orders">
          <div className="admin-orders__heading">
            <div>
              <p className="eyebrow">VENTAS</p>
              <h2>Pedidos recibidos <span>{pedidos.length}</span></h2>
            </div>
            <button
              className="button button--text"
              onClick={() => {
                setAutenticado(false)
                setToken('')
                setPedidos([])
              }}
              type="button"
            >
              Cerrar sesión
            </button>
          </div>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {mensaje && <p className="admin-message" role="status">{mensaje}</p>}
          {pedidos.length === 0 ? (
            <div className="admin-empty">Todavía no hay pedidos registrados.</div>
          ) : (
            <div className="admin-order-list">
              {pedidos.map((pedido) => (
                <article className="admin-order" key={pedido.id}>
                  <div className="admin-order__top">
                    <div>
                      <p className="eyebrow">PEDIDO #{pedido.id}</p>
                      <h3>{pedido.nombreCliente}</h3>
                      <p>{new Date(pedido.creadoEn).toLocaleString('es-BO')}</p>
                    </div>
                    <label className="admin-status">
                      Estado
                      <select
                        disabled={actualizando === pedido.id}
                        onChange={(event) => cambiarEstado(pedido, event.target.value)}
                        value={pedido.estado}
                      >
                        {ESTADOS.map(([valor, etiqueta]) => (
                          <option key={valor} value={valor}>{etiqueta}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="admin-order__contact">
                    <a href={`tel:${pedido.telefono}`}>{pedido.telefono}</a>
                    <span>{pedido.direccion}</span>
                  </div>

                  <div className="admin-order__items">
                    {pedido.detalles.map((detalle) => (
                      <div className="admin-order__item" key={detalle.id}>
                        <span>{detalle.nombreProducto} × {detalle.cantidad}</span>
                        <span>{formatoPrecio.format(detalle.precioUnitarioCentavos / 100)} c/u</span>
                        <strong>{formatoPrecio.format(detalle.subtotalCentavos / 100)}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="admin-order__summary">
                    <span>
                      Pago: {pedido.metodoPago} · {pedido.estado === 'PENDIENTE'
                        ? pedido.clienteDeclaroPago ? 'declarado; verificar en BNB' : 'pendiente'
                        : pedido.estado === 'CANCELADO' ? 'pedido cancelado' : 'verificado por el vendedor'}
                    </span>
                    <span>Subtotal: {formatoPrecio.format(pedido.subtotalCentavos / 100)}</span>
                    <span>Envío: {formatoPrecio.format(pedido.costoEnvioCentavos / 100)}</span>
                    <strong>Total: {formatoPrecio.format(pedido.totalCentavos / 100)}</strong>
                  </div>

                  <div className="admin-order__actions">
                    {pedido.enlaceWhatsAppCliente ? (
                      <a
                        className="button button--dark"
                        href={pedido.enlaceWhatsAppCliente}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Preparar WhatsApp al cliente <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <span className="admin-no-whatsapp">El teléfono del cliente no es válido para WhatsApp.</span>
                    )}
                    <button className="button button--text" onClick={() => copiarPedido(pedido)} type="button">
                      Copiar detalle
                    </button>
                  </div>
                  <p className="admin-order__whatsapp-note">
                    WhatsApp abrirá el chat en la cuenta iniciada en este dispositivo. Revisa el mensaje y pulsa Enviar.
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default AdminPanel
