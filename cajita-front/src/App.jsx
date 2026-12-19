import { useEffect, useMemo, useRef, useState } from 'react'
import campaignImage from './assets/fashion-store-campaign.png'
import logoImage from './assets/fashion-store-logo.png'
import cajitaCampaignImage from './assets/cajita-store-campaign.png'
import cajitaLogoImage from './assets/cajita-store-logo.png'
import qrPagoBnb from './assets/pago-qr-bnb.png'
import { obtenerCategorias, obtenerProductos } from './services/productoService'
import { crearPedido, obtenerCotizacionCompra } from './services/pedidoService'
import { urlImagen } from './services/imagenUrl'
import AdminPanel from './AdminPanel'
import './App.css'

const formatoPrecio = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
})

const anioActual = new Date().getFullYear()
const normalizar = (valor = '') => valor.trim().toLocaleLowerCase('es-BO')

function iconoCategoria(categoria, esCajitaStore) {
  if (!esCajitaStore) {
    return categoria === 'Deportiva' ? '↗' : '♡'
  }

  const iconos = {
    autos: '↗',
    cámaras: '◎',
    chucherías: '✦',
    cocina: '♨',
    electrónicos: '⌁',
    otros: '◇',
  }

  return iconos[normalizar(categoria)] || '✦'
}

function fotosProducto(producto) {
  const fotos = producto.imagenes || []
  const principal = producto.fotoPrincipal || fotos[0]
  return principal
    ? [principal, ...fotos.filter((foto) => foto !== principal)]
    : []
}

function StoreSelection({ onSelect }) {
  return (
    <main className="store-selector">
      <header className="store-selector__intro">
        <p className="eyebrow">BIENVENIDA A NUESTRAS TIENDAS</p>
        <h1>¿Qué te gustaría descubrir?</h1>
        <p>Elige una tienda para explorar sus productos.</p>
      </header>

      <div className="store-selector__options">
        <button
          className="store-choice store-choice--fashion"
          onClick={() => onSelect('FASHION_STORE')}
          type="button"
        >
          <span className="store-choice__logo">
            <img src={logoImage} alt="" />
          </span>
          <span className="store-choice__name">Fashion Store</span>
          <span className="store-choice__description">
            Ropa y prendas para expresar tu estilo.
          </span>
          <span className="store-choice__action">
            Ver ropa <span aria-hidden="true">→</span>
          </span>
        </button>

        <button
          className="store-choice store-choice--cajita"
          onClick={() => onSelect('CAJITA_STORE')}
          type="button"
        >
          <span className="store-choice__logo">
            <img src={cajitaLogoImage} alt="" />
          </span>
          <span className="store-choice__name">Cajita Store</span>
          <span className="store-choice__description">
            Cocina, hogar, cámaras y tecnología.
          </span>
          <span className="store-choice__action">
            Ver artículos <span aria-hidden="true">→</span>
          </span>
        </button>
      </div>
      <p className="store-selector__footer">Dos espacios, muchas cosas que te encantarán.</p>
    </main>
  )
}

function ProductPrice({ producto }) {
  if (!producto.tieneDescuento) {
    return <strong className="product-price__final">{formatoPrecio.format(producto.precioFinal)}</strong>
  }

  return (
    <span className="product-price product-price--discount">
      <s>{formatoPrecio.format(producto.precio)}</s>
      <strong className="product-price__final">{formatoPrecio.format(producto.precioFinal)}</strong>
      <span className="discount-badge">-{producto.ahorroPorcentaje}%</span>
    </span>
  )
}

function Storefront({ tienda, onCambiarTienda }) {
  const esCajitaStore = tienda === 'CAJITA_STORE'
  const nombreTienda = esCajitaStore ? 'Cajita Store' : 'Fashion Store'

  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState('recientes')
  const [productoDetalle, setProductoDetalle] = useState(null)
  const [imagenDetalle, setImagenDetalle] = useState('')
  const [carrito, setCarrito] = useState([])
  const [cliente, setCliente] = useState({
    nombre: '',
    telefono: '',
    direccion: '',
    metodoPago: 'QR BNB',
  })
  const [cotizacionCompra, setCotizacionCompra] = useState(null)
  const [errorCotizacion, setErrorCotizacion] = useState('')
  const [confirmacionPago, setConfirmacionPago] = useState(false)
  const [enviandoPedido, setEnviandoPedido] = useState(false)
  const [errorPedido, setErrorPedido] = useState('')
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null)
  const claveIdempotencia = useRef(crypto.randomUUID())
  const detalleDialogRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      obtenerProductos({ tienda, signal: controller.signal }),
      obtenerCategorias(tienda, { signal: controller.signal }),
    ])
      .then(([productosCargados, categoriasCargadas]) => {
        setProductos(productosCargados)
        setCategorias(categoriasCargadas)
      })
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
  }, [tienda])

  useEffect(() => {
    if (!carrito.length) {
      return undefined
    }

    const controller = new AbortController()
    const productos = carrito.map(({ producto, cantidad }) => ({
      productoId: producto.id,
      cantidad,
    }))
    const timer = setTimeout(() => {
      obtenerCotizacionCompra(productos, { tienda, signal: controller.signal })
        .then(setCotizacionCompra)
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setErrorCotizacion(requestError.message)
          }
        })
    }, 150)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [carrito, tienda])

  useEffect(() => {
    const dialogo = detalleDialogRef.current
    if (!productoDetalle || !dialogo) {
      return undefined
    }

    dialogo.showModal()
    return () => {
      if (dialogo.open) {
        dialogo.close()
      }
    }
  }, [productoDetalle])

  const productosFiltrados = useMemo(() => {
    const resultado = productos.filter((producto) => {
      const coincideCategoria =
        categoriaSeleccionada === 'Todos' ||
        producto.categoriaId === Number(categoriaSeleccionada)
      const textoProducto = normalizar(`${producto.nombre} ${producto.descripcion || ''}`)

      return coincideCategoria && textoProducto.includes(normalizar(busqueda))
    })

    return resultado.sort((primero, segundo) => {
      if (orden === 'precio-menor') {
        return primero.precioFinal - segundo.precioFinal
      }
      if (orden === 'precio-mayor') {
        return segundo.precioFinal - primero.precioFinal
      }
      return new Date(segundo.creadoEn) - new Date(primero.creadoEn)
    })
  }, [busqueda, categoriaSeleccionada, orden, productos])

  const seleccionarCategoria = (categoria) => {
    setCategoriaSeleccionada(categoria)
  }

  const cambiarTienda = (nuevaTienda) => {
    if (nuevaTienda === tienda) {
      return
    }
    if (carrito.length && !window.confirm('Al cambiar de tienda se vaciará el carrito actual. ¿Deseas continuar?')) {
      return
    }
    onCambiarTienda(nuevaTienda)
  }

  const abrirDetalle = (producto) => {
    setProductoDetalle(producto)
    setImagenDetalle(fotosProducto(producto)[0] || '')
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
    setCotizacionCompra(null)
    setErrorCotizacion('')
    setConfirmacionPago(false)
  }

  const cambiarCantidad = (id, cantidad) => {
    setCotizacionCompra(null)
    setErrorCotizacion('')
    setConfirmacionPago(false)
    setCarrito((actual) => actual
      .map((linea) => linea.producto.id === id
        ? { ...linea, cantidad: Math.min(cantidad, linea.producto.stock) }
        : linea)
      .filter((linea) => linea.cantidad > 0))
  }

  const subtotalCarrito = cotizacionCompra
    ? cotizacionCompra.subtotalCentavos / 100
    : null
  const costoEnvio = cotizacionCompra
    ? cotizacionCompra.costoEnvioCentavos / 100
    : null
  const totalPagar = cotizacionCompra
    ? cotizacionCompra.totalCentavos / 100
    : null

  const enviarPedido = async (event) => {
    event.preventDefault()
    if (!confirmacionPago || !cotizacionCompra) {
      return
    }
    setErrorPedido('')
    setEnviandoPedido(true)

    try {
      const respuesta = await crearPedido({
        tienda,
        cliente,
        pagoDeclarado: true,
        totalCotizadoCentavos: cotizacionCompra.totalCentavos,
        productos: carrito.map(({ producto, cantidad }) => ({
          productoId: producto.id,
          cantidad,
        })),
      }, claveIdempotencia.current)
      setPedidoConfirmado(respuesta)
      setCarrito([])
      setConfirmacionPago(false)
      claveIdempotencia.current = crypto.randomUUID()
    } catch (requestError) {
      setErrorPedido(requestError.message)
    } finally {
      setEnviandoPedido(false)
    }
  }

  return (
    <div className={`storefront${esCajitaStore ? ' storefront--cajita' : ''}`}>
      <div className="announcement">
        <span>{esCajitaStore ? 'DETALLES PARA CADA DÍA' : 'ESTILO PARA CADA DÍA'}</span>
        <span className="announcement__divider" aria-hidden="true">
          ✦
        </span>
        <span>{esCajitaStore ? 'DESCUBRE ALGO ESPECIAL' : 'NUEVA TEMPORADA · NUEVOS FAVORITOS'}</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#inicio" aria-label={`${nombreTienda}, inicio`}>
          <img src={esCajitaStore ? cajitaLogoImage : logoImage} alt={nombreTienda} />
        </a>

        <nav className="main-nav" aria-label="Navegación principal">
          <div className="store-tabs" role="group" aria-label="Cambiar de tienda">
            <button
              aria-pressed={!esCajitaStore}
              className={!esCajitaStore ? 'store-tab store-tab--active' : 'store-tab'}
              onClick={() => cambiarTienda('FASHION_STORE')}
              type="button"
            >
              Fashion Store
            </button>
            <button
              aria-pressed={esCajitaStore}
              className={esCajitaStore ? 'store-tab store-tab--active' : 'store-tab'}
              onClick={() => cambiarTienda('CAJITA_STORE')}
              type="button"
            >
              Cajita Store
            </button>
          </div>
          <div className="main-nav__links">
            <a href="#inicio">Inicio</a>
            <a href="#categorias">Categorías</a>
            <a href="#productos">Catálogo</a>
            <a href="#pedido">Carrito ({carrito.length})</a>
          </div>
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
            placeholder={esCajitaStore ? 'Buscar artículos' : 'Buscar prendas'}
            aria-label={esCajitaStore ? 'Buscar artículos' : 'Buscar prendas'}
          />
        </label>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero__copy">
            <p className="eyebrow"><span /> {esCajitaStore ? 'UN DETALLE PARA TI' : 'TU ESTILO, TU MOOD'}</p>
            <h1>
              {esCajitaStore
                ? <>Pequeñas cosas, <em>grandes sonrisas.</em></>
                : <>Vístete para sentirte <em>increíble.</em></>}
            </h1>
            <p className="hero__description">
              {esCajitaStore
                ? 'Descubre artículos especiales para disfrutar, regalar y acompañarte cada día.'
                : 'Prendas cómodas, colores que inspiran y estilos para acompañarte en cada plan.'}
            </p>
            <div className="hero__actions">
              <a className="button button--dark" href="#productos">
                {esCajitaStore ? 'Explorar artículos' : 'Explorar colección'} <span aria-hidden="true">→</span>
              </a>
              <a
                className="button button--text"
                href="#productos"
                onClick={() => seleccionarCategoria(
                  esCajitaStore
                    ? 'Todos'
                    : categorias.find((categoria) => normalizar(categoria.nombre) === 'deportiva')?.id.toString() || 'Todos',
                )}
              >
                {esCajitaStore ? 'Ver catálogo' : 'Ver deportiva'}
              </a>
              <button
                className="button button--text store-switch"
                onClick={() => cambiarTienda(null)}
                type="button"
              >
                <span aria-hidden="true">←</span> Regresar
              </button>
            </div>
            <div className="hero__note">
              <span className="hero__note-icon" aria-hidden="true">{esCajitaStore ? '✦' : '♡'}</span>
              <span>{esCajitaStore ? 'Un mundo de artículos por descubrir.' : 'Hecho para moverte a tu manera.'}</span>
            </div>
          </div>
          <div className="hero__visual">
            <img
              src={esCajitaStore ? cajitaCampaignImage : campaignImage}
              alt={esCajitaStore
                ? 'Bienvenidos a Cajita Store'
                : 'Colección Fashion Store de hoodies en tonos pastel y negro'}
            />
            {!esCajitaStore && (
              <span className="hero__sticker">NUEVA<br />COLECCIÓN</span>
            )}
          </div>
          <span className="hero__decoration hero__decoration--one" aria-hidden="true" />
          <span className="hero__decoration hero__decoration--two" aria-hidden="true" />
        </section>

        <section className="category-section" id="categorias">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{esCajitaStore ? 'ENCUENTRA LO QUE BUSCAS' : 'ENCUENTRA TU ESTILO'}</p>
              <h2>Compra por categoría</h2>
            </div>
            <span className="section-heading__detail">
              {esCajitaStore ? 'Categorías para encontrar tus favoritos' : 'Un look para cada versión de ti'}
            </span>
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
                className={`category-chip ${categoriaSeleccionada === String(categoria.id) ? 'category-chip--active' : ''}`}
                key={categoria.id}
                onClick={() => seleccionarCategoria(String(categoria.id))}
                type="button"
              >
                <span className="category-chip__icon" aria-hidden="true">{iconoCategoria(categoria.nombre, esCajitaStore)}</span>
                {categoria.nombre}
              </button>
            ))}
          </div>
        </section>

        <section className="catalog-section" id="productos">
          <div className="section-heading catalog-heading">
            <div>
              <p className="eyebrow">{nombreTienda.toLocaleUpperCase('es-BO')}</p>
              <h2>
                {categoriaSeleccionada === 'Todos'
                  ? esCajitaStore ? 'Artículos para ti' : 'Piezas para amar'
                  : categorias.find((categoria) => String(categoria.id) === categoriaSeleccionada)?.nombre}
              </h2>
            </div>
            <div className="catalog-heading__tools">
              <label className="sort-control">
                Ordenar
                <select
                  onChange={(event) => setOrden(event.target.value)}
                  value={orden}
                >
                  <option value="recientes">Más recientes</option>
                  <option value="precio-menor">Menor precio</option>
                  <option value="precio-mayor">Mayor precio</option>
                </select>
              </label>
              {!cargando && !error && (
              <span className="product-count">
                {productosFiltrados.length}{' '}
                {productosFiltrados.length === 1
                  ? esCajitaStore ? 'artículo' : 'prenda'
                  : esCajitaStore ? 'artículos' : 'prendas'}
              </span>
              )}
            </div>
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
                  ? esCajitaStore ? 'Aún no hay artículos publicados' : 'Aún no hay prendas publicadas'
                  : categoriaSeleccionada !== 'Todos'
                    ? 'Aún no hay productos en esta categoría'
                  : esCajitaStore ? 'No encontramos artículos con esos filtros' : 'No encontramos prendas con esos filtros'}
              </h3>
              <p>
                {productos.length === 0
                  ? esCajitaStore
                    ? 'Estamos preparando el catálogo. Pronto habrá nuevos artículos para descubrir.'
                    : 'Estamos preparando la colección. Pronto habrá nuevas prendas para descubrir.'
                  : categoriaSeleccionada !== 'Todos'
                    ? 'Prueba otra categoría o vuelve a ver todos los productos.'
                    : 'Prueba con otro nombre o cambia tus filtros.'}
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
                    {producto.fotoPrincipal ? (
                      <img
                        src={urlImagen(producto.fotoPrincipal)}
                        alt={producto.nombre}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="product-placeholder" aria-hidden="true">
                        <span>{esCajitaStore ? 'CS' : 'FS'}</span>
                        <small>{esCajitaStore ? 'CAJITA STORE' : 'FASHION STORE'}</small>
                      </div>
                    )}
                    {producto.tieneDescuento && (
                      <span className="product-card__discount">-{producto.ahorroPorcentaje}%</span>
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
                    <ProductPrice producto={producto} />
                    <span className="product-card__stock">
                      {producto.stock > 0
                        ? `${producto.stock} disponibles`
                        : 'Agotado'}
                    </span>
                    <button
                      className="button button--text product-card__details"
                      onClick={() => abrirDetalle(producto)}
                      type="button"
                    >
                      Ver detalles
                    </button>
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
                Tu pedido quedó pendiente de verificación del pago. El vendedor revisará el depósito y te enviará
                el detalle por WhatsApp al número {pedidoConfirmado.pedido.telefono}.
              </p>
              {pedidoConfirmado.pedido.enlaceGrupoWhatsApp && (
                <a
                  className="button button--dark"
                  href={pedidoConfirmado.pedido.enlaceGrupoWhatsApp}
                  rel="noreferrer"
                  target="_blank"
                >
                  Unirme al grupo de entregas <span aria-hidden="true">↗</span>
                </a>
              )}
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
                {carrito.map(({ producto, cantidad }) => {
                  const detalleCotizado = cotizacionCompra?.detalles.find(
                    (detalle) => detalle.productoId === producto.id,
                  )

                  return (
                    <article className="cart-item" key={producto.id}>
                      <div className="cart-item__details">
                        <h3>{producto.nombre}</h3>
                        <span>
                          {detalleCotizado
                            ? `${formatoPrecio.format(detalleCotizado.precioUnitarioCentavos / 100)} c/u`
                            : 'Cotizando…'}
                        </span>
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
                      <strong>
                        {detalleCotizado
                          ? formatoPrecio.format(detalleCotizado.subtotalCentavos / 100)
                          : 'Cotizando…'}
                      </strong>
                    </article>
                  )
                })}
                <div className="cart-subtotal">
                  <span>Productos</span>
                  <strong>
                    {subtotalCarrito === null ? 'Calculando…' : formatoPrecio.format(subtotalCarrito)}
                  </strong>
                  <span>Envío</span>
                  <strong>
                    {costoEnvio === null ? 'Calculando…' : formatoPrecio.format(costoEnvio)}
                  </strong>
                  <span>Total a pagar</span>
                  <strong>{totalPagar === null ? '—' : formatoPrecio.format(totalPagar)}</strong>
                  <small>El total y el costo de envío se calculan y validan en el servidor.</small>
                </div>
              </div>

              <form className="checkout-form" onSubmit={enviarPedido}>
                <section className="qr-payment" aria-labelledby="qr-payment-title">
                  <p className="eyebrow">PAGO POR QR</p>
                  <h3 id="qr-payment-title">Paga con QR BNB</h3>
                  {totalPagar === null ? (
                    <p className="checkout-error" role="status">Cargando el total final…</p>
                  ) : (
                    <strong className="qr-payment__amount">
                      Total exacto: {formatoPrecio.format(totalPagar)}
                    </strong>
                  )}
                  {errorCotizacion && (
                    <p className="checkout-error" role="alert">
                      {errorCotizacion}
                    </p>
                  )}
                  <a
                    className="qr-payment__image-link"
                    href={qrPagoBnb}
                    rel="noreferrer"
                    target="_blank"
                    aria-label="Abrir el código QR BNB en tamaño completo"
                  >
                    <img
                      className="qr-payment__image"
                      src={qrPagoBnb}
                      alt="Código QR de BNB. Pagar a Ortuño Guzman Dayana Saleth, cuenta destino 3503622768, concepto cajita."
                    />
                  </a>
                  <p className="qr-payment__instructions">
                    Escanea el QR, escribe el total exacto indicado arriba y verifica el titular antes de pagar.
                    El código muestra Bs 0,00 como monto inicial; ingresa el total de tu compra.
                  </p>
                  <dl className="qr-payment__account">
                    <div><dt>Titular</dt><dd>Ortuño Guzman Dayana Saleth</dd></div>
                    <div><dt>Cuenta BNB</dt><dd>3503622768</dd></div>
                    <div><dt>Concepto</dt><dd>Cajita · pedido de tienda</dd></div>
                    <div><dt>Vigencia del QR</dt><dd>15 de diciembre de 2027</dd></div>
                  </dl>
                </section>

                <h3>Datos para la entrega</h3>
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
                <label className="checkout-payment-confirmation">
                  <input
                    checked={confirmacionPago}
                    onChange={(event) => setConfirmacionPago(event.target.checked)}
                    required
                    type="checkbox"
                  />
                  <span>
                    Ya pagué {totalPagar === null ? 'el total indicado' : formatoPrecio.format(totalPagar)} por QR BNB.
                    Entiendo que la tienda verificará el depósito antes de confirmar el pedido.
                  </span>
                </label>
                <p className="checkout-note">
                  El pedido queda pendiente hasta que el vendedor verifique el pago en BNB.
                </p>
                {errorPedido && <p className="checkout-error" role="alert">{errorPedido}</p>}
                <button
                  className="button button--dark checkout-submit"
                  disabled={enviandoPedido || !cotizacionCompra || !confirmacionPago}
                  type="submit"
                >
                  {enviandoPedido
                    ? 'Registrando pedido…'
                    : `Registrar pedido · ${totalPagar === null ? 'calculando' : formatoPrecio.format(totalPagar)}`}
                </button>
                <p className="checkout-note">
                  El servidor volverá a validar el total y las existencias antes de registrar el pedido.
                </p>
              </form>
            </div>
          )}
        </section>

        <section className="closing-banner">
          <span className="closing-banner__heart" aria-hidden="true">♡</span>
          <div>
            <p className="eyebrow">
              {esCajitaStore ? 'TU PRÓXIMO ARTÍCULO TE ESPERA' : 'TU PRÓXIMO FAVORITO TE ESPERA'}
            </p>
            <h2>{esCajitaStore ? 'Encuentra algo especial para ti.' : 'La moda se disfruta siendo tú.'}</h2>
          </div>
          <a className="button button--dark" href="#categorias">
            {esCajitaStore ? 'Ver categorías' : 'Explorar estilos'} <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>

      {productoDetalle && (
        <dialog
          aria-labelledby="product-detail-title"
          className="product-detail-dialog"
          onCancel={(event) => {
            event.preventDefault()
            setProductoDetalle(null)
          }}
          onClick={(event) => {
            if (event.target === detalleDialogRef.current) {
              setProductoDetalle(null)
            }
          }}
          ref={detalleDialogRef}
        >
          <article className="product-detail">
            <button
              aria-label="Cerrar detalle del producto"
              className="product-detail__close"
              onClick={() => setProductoDetalle(null)}
              type="button"
            >
              ×
            </button>
            <div className="product-detail__gallery">
              <div className="product-detail__main-image">
                {imagenDetalle ? (
                  <img src={urlImagen(imagenDetalle)} alt={productoDetalle.nombre} />
                ) : (
                  <div className="product-placeholder" aria-hidden="true">
                    <span>{esCajitaStore ? 'CS' : 'FS'}</span>
                  </div>
                )}
              </div>
              {fotosProducto(productoDetalle).length > 1 && (
                <div className="product-detail__thumbnails" aria-label="Fotos del producto">
                  {fotosProducto(productoDetalle).map((foto, indice) => (
                    <button
                      aria-label={`Ver foto ${indice + 1}`}
                      aria-pressed={imagenDetalle === foto}
                      className={imagenDetalle === foto ? 'product-detail__thumbnail product-detail__thumbnail--active' : 'product-detail__thumbnail'}
                      key={foto}
                      onClick={() => setImagenDetalle(foto)}
                      type="button"
                    >
                      <img src={urlImagen(foto)} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="product-detail__copy">
              <p className="eyebrow">{productoDetalle.categoria}</p>
              <h2 id="product-detail-title">{productoDetalle.nombre}</h2>
              <ProductPrice producto={productoDetalle} />
              {productoDetalle.descripcion && <p className="product-detail__description">{productoDetalle.descripcion}</p>}
              <p className="product-detail__availability">
                {productoDetalle.stock > 0
                  ? `${productoDetalle.stock} disponibles`
                  : 'Agotado'}
              </p>
              <button
                className="button button--dark"
                disabled={productoDetalle.stock < 1}
                onClick={() => {
                  agregarAlCarrito(productoDetalle)
                  setProductoDetalle(null)
                }}
                type="button"
              >
                Agregar al carrito
              </button>
            </div>
          </article>
        </dialog>
      )}

      <footer className="site-footer">
        <a className="brand brand--footer" href="#inicio" aria-label={`${nombreTienda}, inicio`}>
          <img src={esCajitaStore ? cajitaLogoImage : logoImage} alt="" />
        </a>
        <p>{esCajitaStore ? 'Artículos para todos los días.' : 'Moda para todos los días, a tu manera.'}</p>
        <span>© {anioActual} {nombreTienda}</span>
        <a className="admin-link" href="/admin">Administración</a>
      </footer>
    </div>
  )
}

function App() {
  const [tiendaSeleccionada, setTiendaSeleccionada] = useState(null)

  if (window.location.pathname.replace(/\/+$/, '') === '/admin') {
    return <AdminPanel />
  }

  if (!tiendaSeleccionada) {
    return <StoreSelection onSelect={setTiendaSeleccionada} />
  }

  return (
    <Storefront
      tienda={tiendaSeleccionada}
      onCambiarTienda={setTiendaSeleccionada}
    />
  )
}

export default App
