import { useEffect, useMemo, useRef, useState } from 'react'
import campaignImage from './assets/fashion-store-campaign.png'
import logoImage from './assets/fashion-store-logo.png'
import { obtenerProductos } from './services/productoService'
import { crearPedido } from './services/pedidoService'
import AdminPanel from './AdminPanel'
import './App.css'

const CATEGORIAS_BASE = [
  'Deportiva',
  'Hoodies',
  'Blusas',
  'Pantalones',
  'Accesorios',
]

const formatoPrecio = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})

const anioActual = new Date().getFullYear()
const normalizar = (valor = '') => valor.trim().toLocaleLowerCase('es-MX')

function Storefront() {
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')
  const [carrito, setCarrito] = useState([])
  const [cliente, setCliente] = useState({
    nombre: '',
    telefono: '',
    direccion: '',
    metodoPago: 'Transferencia bancaria',
  })
  const [enviandoPedido, setEnviandoPedido] = useState(false)
  const [errorPedido, setErrorPedido] = useState('')
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null)
  const claveIdempotencia = useRef(crypto.randomUUID())

  useEffect(() => {
    const controller = new AbortController()

    obtenerProductos({ signal: controller.signal })
      .then(setProductos)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          console.error(requestError)
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false)
        }
      })

    return () => controller.abort()
  }, [])

  const categorias = useMemo(() => {
    const disponibles = [...CATEGORIAS_BASE]

    productos.forEach((producto) => {
      const categoria = producto.categoria?.trim()
      if (categoria && !disponibles.some((item) => normalizar(item) === normalizar(categoria))) {
        disponibles.push(categoria)
      }
    })

    return disponibles
  }, [productos])

  const productosFiltrados = productos.filter((producto) => {
    const coincideCategoria =
      categoriaSeleccionada === 'Todos' ||
      normalizar(producto.categoria) === normalizar(categoriaSeleccionada)
    const textoProducto = normalizar(
      `${producto.nombre} ${producto.descripcion || ''} ${producto.categoria || ''}`,
    )

    return coincideCategoria && textoProducto.includes(normalizar(busqueda))
  })

  const seleccionarCategoria = (categoria) => {
    setCategoriaSeleccionada(categoria)
  }

  const agregarAlCarrito = (producto) => {
    setCarrito((actual) => {
      const existente = actual.find((linea) => linea.producto.id === producto.id)
      if (existente) {
        return actual.map((linea) =>
          linea.producto.id === producto.id
            ? { ...linea, cantidad: Math.min(linea.cantidad + 1, producto.stock) }
            : linea,
        )
      }
      return [...actual, { producto, cantidad: 1 }]
    })
    setErrorPedido('')
  }

  const cambiarCantidad = (id, cantidad) => {
    setCarrito((actual) => actual
      .map((linea) => linea.producto.id === id
        ? { ...linea, cantidad: Math.min(cantidad, linea.producto.stock) }
        : linea)
      .filter((linea) => linea.cantidad > 0))
  }

  const subtotalCarrito = carrito.reduce(
    (total, linea) => total + linea.producto.precio * linea.cantidad,
    0,
  )

  const enviarPedido = async (event) => {
    event.preventDefault()
    setErrorPedido('')
    setEnviandoPedido(true)

    try {
      const respuesta = await crearPedido({
        cliente,
        productos: carrito.map(({ producto, cantidad }) => ({
          productoId: producto.id,
          cantidad,
        })),
      }, claveIdempotencia.current)
      setPedidoConfirmado(respuesta)
      setCarrito([])
      claveIdempotencia.current = crypto.randomUUID()
    } catch (requestError) {
      setErrorPedido(requestError.message)
    } finally {
      setEnviandoPedido(false)
    }
  }

  return (
    <>
      <div className="announcement">
        <span>ESTILO PARA CADA DÍA</span>
        <span className="announcement__divider" aria-hidden="true">
          ✦
        </span>
        <span>NUEVA TEMPORADA · NUEVOS FAVORITOS</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Fashion Store, inicio">
          <img src={logoImage} alt="Fashion Store" />
        </a>

        <nav className="main-nav" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#categorias">Categorías</a>
          <a href="#productos">Catálogo</a>
          <a href="#pedido">Carrito ({carrito.length})</a>
        </nav>

        <label className="search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            type="search"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar prendas"
            aria-label="Buscar prendas"
          />
        </label>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero__copy">
            <p className="eyebrow"><span /> TU ESTILO, TU MOOD</p>
            <h1>Vístete para sentirte <em>increíble.</em></h1>
            <p className="hero__description">
              Prendas cómodas, colores que inspiran y estilos para acompañarte
              en cada plan.
            </p>
            <div className="hero__actions">
              <a className="button button--dark" href="#productos">
                Explorar colección <span aria-hidden="true">→</span>
              </a>
              <a
                className="button button--text"
                href="#productos"
                onClick={() => seleccionarCategoria('Deportiva')}
              >
                Ver deportiva
              </a>
            </div>
            <div className="hero__note">
              <span className="hero__note-icon" aria-hidden="true">♡</span>
              <span>Hecho para moverte a tu manera.</span>
            </div>
          </div>
          <div className="hero__visual">
            <img
              src={campaignImage}
              alt="Colección Fashion Store de hoodies en tonos pastel y negro"
            />
            <span className="hero__sticker">NUEVA<br />COLECCIÓN</span>
          </div>
          <span className="hero__decoration hero__decoration--one" aria-hidden="true" />
          <span className="hero__decoration hero__decoration--two" aria-hidden="true" />
        </section>

        <section className="category-section" id="categorias">
          <div className="section-heading">
            <div>
              <p className="eyebrow">ENCUENTRA TU ESTILO</p>
              <h2>Compra por categoría</h2>
            </div>
            <span className="section-heading__detail">Un look para cada versión de ti</span>
          </div>

          <div className="category-list" role="group" aria-label="Filtrar por categoría">
            <button
              className={`category-chip ${categoriaSeleccionada === 'Todos' ? 'category-chip--active' : ''}`}
              onClick={() => seleccionarCategoria('Todos')}
              type="button"
            >
              <span className="category-chip__icon" aria-hidden="true">✦</span>
              Todo
            </button>
            {categorias.map((categoria) => (
              <button
                className={`category-chip ${normalizar(categoriaSeleccionada) === normalizar(categoria) ? 'category-chip--active' : ''}`}
                key={categoria}
                onClick={() => seleccionarCategoria(categoria)}
                type="button"
              >
                <span className="category-chip__icon" aria-hidden="true">
                  {categoria === 'Deportiva' ? '↗' : '♡'}
                </span>
                {categoria}
              </button>
            ))}
          </div>
        </section>

        <section className="catalog-section" id="productos">
          <div className="section-heading catalog-heading">
            <div>
              <p className="eyebrow">FASHION STORE</p>
              <h2>
                {categoriaSeleccionada === 'Todos'
                  ? 'Piezas para amar'
                  : categoriaSeleccionada}
              </h2>
            </div>
            {!cargando && !error && (
              <span className="product-count">
                {productosFiltrados.length}{' '}
                {productosFiltrados.length === 1 ? 'prenda' : 'prendas'}
              </span>
            )}
          </div>

          {error && (
            <p className="catalog-message catalog-message--error" role="alert">
              No pudimos cargar el catálogo. Comprueba que el backend y PostgreSQL
              estén en ejecución.
            </p>
          )}

          {cargando && (
            <p className="catalog-message" role="status">
              Preparando tus favoritos...
            </p>
          )}

          {!cargando && !error && productosFiltrados.length === 0 && (
            <div className="empty-state">
              <span className="empty-state__heart" aria-hidden="true">♡</span>
              <h3>
                {productos.length === 0
                  ? 'Muy pronto habrá prendas aquí'
                  : 'No encontramos prendas con esos filtros'}
              </h3>
              <p>
                {productos.length === 0
                  ? 'Estamos preparando la colección. Vuelve pronto para descubrirla.'
                  : 'Prueba otra categoría o cambia tu búsqueda.'}
              </p>
              {(categoriaSeleccionada !== 'Todos' || busqueda) && (
                <button
                  className="button button--text"
                  onClick={() => {
                    seleccionarCategoria('Todos')
                    setBusqueda('')
                  }}
                  type="button"
                >
                  Ver todo el catálogo
                </button>
              )}
            </div>
          )}

          {!cargando && !error && productosFiltrados.length > 0 && (
            <ul className="product-grid">
              {productosFiltrados.map((producto) => (
                <li className="product-card" key={producto.id}>
                  <div className="product-card__media">
                    {producto.imagen ? (
                      <img
                        src={producto.imagen}
                        alt={producto.nombre}
                        loading="lazy"
                      />
                    ) : (
                      <div className="product-placeholder" aria-hidden="true">
                        <span>FS</span>
                        <small>FASHION STORE</small>
                      </div>
                    )}
                    {producto.categoria && (
                      <span className="product-card__tag">{producto.categoria}</span>
                    )}
                  </div>
                  <div className="product-card__info">
                    <div className="product-card__title-row">
                      <h3>{producto.nombre}</h3>
                      <span className="product-card__heart" aria-hidden="true">♡</span>
                    </div>
                    {producto.descripcion && <p>{producto.descripcion}</p>}
                    <strong>{formatoPrecio.format(producto.precio)}</strong>
                    <span className="product-card__stock">
                      {producto.stock > 0
                        ? `${producto.stock} disponibles`
                        : 'Agotado'}
                    </span>
                    <button
                      className="button button--dark product-card__add"
                      disabled={producto.stock < 1}
                      onClick={() => agregarAlCarrito(producto)}
                      type="button"
                    >
                      Agregar al carrito
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="checkout-section" id="pedido">
          <div className="section-heading">
            <div>
              <p className="eyebrow">TU COMPRA</p>
              <h2>Carrito y entrega</h2>
            </div>
            <span className="product-count">{carrito.length} {carrito.length === 1 ? 'producto' : 'productos'}</span>
          </div>

          {pedidoConfirmado ? (
            <div className="checkout-success" role="status">
              <span className="checkout-success__icon" aria-hidden="true">✓</span>
              <p className="eyebrow">COMPRA REGISTRADA</p>
              <h3>¡Gracias por tu compra, {pedidoConfirmado.pedido.nombreCliente}!</h3>
              <p>Tu número de pedido es <strong>#{pedidoConfirmado.pedido.id}</strong>.</p>
              <p className="checkout-success__note">
                El vendedor puede enviarte los detalles por WhatsApp al número {pedidoConfirmado.pedido.telefono}.
                El mensaje se enviará manualmente desde el panel de pedidos.
              </p>
              <button
                className="button button--text"
                onClick={() => setPedidoConfirmado(null)}
                type="button"
              >
                Volver al catálogo
              </button>
            </div>
          ) : carrito.length === 0 ? (
            <div className="checkout-empty">
              <p>Tu carrito está esperando sus favoritos.</p>
              <a className="button button--text" href="#productos">Explorar catálogo</a>
            </div>
          ) : (
            <div className="checkout-layout">
              <div className="cart-list">
                {carrito.map(({ producto, cantidad }) => (
                  <article className="cart-item" key={producto.id}>
                    <div className="cart-item__details">
                      <h3>{producto.nombre}</h3>
                      <span>{formatoPrecio.format(producto.precio)} c/u</span>
                    </div>
                    <div className="cart-item__quantity" aria-label={`Cantidad de ${producto.nombre}`}>
                      <button
                        aria-label={`Quitar una unidad de ${producto.nombre}`}
                        onClick={() => cambiarCantidad(producto.id, cantidad - 1)}
                        type="button"
                      >−</button>
                      <span>{cantidad}</span>
                      <button
                        aria-label={`Agregar una unidad de ${producto.nombre}`}
                        disabled={cantidad >= producto.stock}
                        onClick={() => cambiarCantidad(producto.id, cantidad + 1)}
                        type="button"
                      >+</button>
                    </div>
                    <strong>{formatoPrecio.format(producto.precio * cantidad)}</strong>
                  </article>
                ))}
                <div className="cart-subtotal">
                  <span>Subtotal de productos</span>
                  <strong>{formatoPrecio.format(subtotalCarrito)}</strong>
                  <small>El costo de envío se calcula en el servidor al confirmar la compra.</small>
                </div>
              </div>

              <form className="checkout-form" onSubmit={enviarPedido}>
                <h3>Datos de entrega</h3>
                <label>
                  Nombre completo
                  <input
                    autoComplete="name"
                    maxLength="120"
                    onChange={(event) => setCliente({ ...cliente, nombre: event.target.value })}
                    required
                    value={cliente.nombre}
                  />
                </label>
                <label>
                  Teléfono
                  <input
                    autoComplete="tel"
                    maxLength="30"
                    onChange={(event) => setCliente({ ...cliente, telefono: event.target.value })}
                    required
                    type="tel"
                    value={cliente.telefono}
                  />
                </label>
                <label>
                  Dirección de entrega
                  <textarea
                    autoComplete="street-address"
                    maxLength="500"
                    onChange={(event) => setCliente({ ...cliente, direccion: event.target.value })}
                    required
                    rows="3"
                    value={cliente.direccion}
                  />
                </label>
                <label>
                  Método de pago
                  <select
                    onChange={(event) => setCliente({ ...cliente, metodoPago: event.target.value })}
                    value={cliente.metodoPago}
                  >
                    <option>Transferencia bancaria</option>
                    <option>Pago contra entrega</option>
                  </select>
                </label>
                {errorPedido && <p className="checkout-error" role="alert">{errorPedido}</p>}
                <button className="button button--dark checkout-submit" disabled={enviandoPedido} type="submit">
                  {enviandoPedido ? 'Registrando compra…' : `Confirmar compra · ${formatoPrecio.format(subtotalCarrito)}`}
                </button>
                <p className="checkout-note">El total final, incluido el envío, se confirma al registrar el pedido.</p>
              </form>
            </div>
          )}
        </section>

        <section className="closing-banner">
          <span className="closing-banner__heart" aria-hidden="true">♡</span>
          <div>
            <p className="eyebrow">TU PRÓXIMO FAVORITO TE ESPERA</p>
            <h2>La moda se disfruta siendo tú.</h2>
          </div>
          <a className="button button--dark" href="#categorias">
            Explorar estilos <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand brand--footer" href="#inicio" aria-label="Fashion Store, inicio">
          <img src={logoImage} alt="" />
        </a>
        <p>Moda para todos los días, a tu manera.</p>
        <span>© {anioActual} Fashion Store</span>
        <a className="admin-link" href="/admin">Administración</a>
      </footer>
    </>
  )
}

function App() {
  if (window.location.pathname.replace(/\/+$/, '') === '/admin') {
    return <AdminPanel />
  }

  return <Storefront />
}

export default App
