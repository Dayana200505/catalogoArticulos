import { useEffect, useMemo, useState } from 'react'
import {
  eliminarProductoAdmin,
  guardarCategoriaAdmin,
  guardarProductoAdmin,
  obtenerCategoriasAdmin,
  obtenerProductosAdmin,
  subirImagenesAdmin,
} from '../services/adminService'
import { urlImagen } from '../services/imagenUrl'

const TIENDAS = [
  { id: 'FASHION_STORE', nombre: 'Fashion Store' },
  { id: 'CAJITA_STORE', nombre: 'Cajita Store' },
]
const FORMULARIO_VACIO = {
  tienda: 'FASHION_STORE',
  categoriaId: '',
  nombre: '',
  descripcion: '',
  precio: '',
  stock: '0',
  imagenes: [],
  fotoPrincipal: '',
  tieneDescuento: false,
  tipoDescuento: 'PORCENTAJE',
  porcentajeDescuento: '10',
  precioDescuento: '',
  publicado: true,
}
const formatoPrecio = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
})

async function optimizarImagen(archivo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
    throw new Error('Elige imágenes JPG, PNG o WebP.')
  }
  if (archivo.size > 5 * 1024 * 1024) {
    throw new Error('Cada imagen debe pesar 5 MB o menos.')
  }

  const bitmap = await createImageBitmap(archivo)
  const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * escala))
  canvas.height = Math.max(1, Math.round(bitmap.height * escala))
  const contexto = canvas.getContext('2d')
  if (!contexto) {
    bitmap.close()
    throw new Error('No se pudo preparar la imagen en este navegador.')
  }
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82))
  if (!blob) {
    throw new Error('No se pudo optimizar una de las imágenes.')
  }
  const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'producto'
  return new File([blob], `${nombre}.webp`, { type: 'image/webp' })
}

function payloadDesdeProducto(producto, publicado = producto.publicado) {
  const tipoDescuento = producto.porcentajeDescuento
    ? 'PORCENTAJE'
    : producto.precioDescuento !== null
      ? 'PRECIO_FINAL'
      : 'PORCENTAJE'
  return {
    id: producto.id,
    tienda: producto.tienda,
    categoriaId: producto.categoriaId,
    nombre: producto.nombre,
    descripcion: producto.descripcion || '',
    precio: producto.precio,
    stock: producto.stock,
    imagenes: producto.imagenes,
    fotoPrincipal: producto.fotoPrincipal,
    tieneDescuento: producto.tieneDescuento,
    tipoDescuento,
    porcentajeDescuento: producto.porcentajeDescuento,
    precioDescuento: producto.precioDescuento,
    publicado,
  }
}

function precioPromocional(form) {
  const precio = Number(form.precio)
  if (!form.tieneDescuento || !Number.isFinite(precio) || precio <= 0) return null
  if (form.tipoDescuento === 'PORCENTAJE') {
    const porcentaje = Number(form.porcentajeDescuento)
    if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje >= 100) return null
    return Math.round(precio * 100 * (100 - porcentaje) / 100) / 100
  }
  const precioFijo = Number(form.precioDescuento)
  return Number.isFinite(precioFijo) && precioFijo > 0 && precioFijo < precio
    ? precioFijo
    : null
}

function ProductsSection({ token }) {
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [filtroTienda, setFiltroTienda] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [form, setForm] = useState(FORMULARIO_VACIO)
  const [productoEditando, setProductoEditando] = useState(null)
  const [categoriaNueva, setCategoriaNueva] = useState('')
  const [mostrarNuevaCategoria, setMostrarNuevaCategoria] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activa = true
    Promise.all([
        obtenerProductosAdmin(token, filtroTienda ? { tienda: filtroTienda } : {}),
        obtenerCategoriasAdmin(token, { tienda: 'FASHION_STORE' }),
        obtenerCategoriasAdmin(token, { tienda: 'CAJITA_STORE' }),
      ])
      .then(([listaProductos, fashion, cajita]) => {
        if (activa) {
          setProductos(listaProductos)
          setCategorias([...fashion, ...cajita])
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
  }, [filtroTienda, recarga, token])

  const categoriasFormulario = useMemo(
    () => categorias.filter((categoria) => categoria.tienda === form.tienda),
    [categorias, form.tienda],
  )
  const categoriasFiltro = useMemo(
    () => categorias.filter((categoria) => !filtroTienda || categoria.tienda === filtroTienda),
    [categorias, filtroTienda],
  )
  const productosVisibles = useMemo(() => productos.filter((producto) => {
    const coincideCategoria = !filtroCategoria || producto.categoriaId === Number(filtroCategoria)
    const coincideTexto = producto.nombre.toLocaleLowerCase('es-BO')
      .includes(busqueda.trim().toLocaleLowerCase('es-BO'))
    return coincideCategoria && coincideTexto
  }), [busqueda, filtroCategoria, productos])
  const finalPromocional = precioPromocional(form)

  const actualizarCampo = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }))
  }

  const cambiarTiendaFormulario = (nuevaTienda) => {
    setForm((actual) => ({ ...actual, tienda: nuevaTienda, categoriaId: '' }))
    setCategoriaNueva('')
    setMostrarNuevaCategoria(false)
  }

  const agregarCategoriaEnFormulario = async () => {
    const nombre = categoriaNueva.trim()
    if (!nombre) {
      setError('Escribe el nombre de la nueva categoría.')
      return
    }
    setError('')
    try {
      const creada = await guardarCategoriaAdmin(token, { tienda: form.tienda, nombre })
      setCategorias((actuales) => [...actuales, creada])
      setForm((actual) => ({ ...actual, categoriaId: String(creada.id) }))
      setCategoriaNueva('')
      setMostrarNuevaCategoria(false)
      setMensaje(`Se creó la categoría «${creada.nombre}».`)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const seleccionarImagenes = async (event) => {
    const archivos = Array.from(event.target.files || [])
    event.target.value = ''
    if (!archivos.length) return
    if (form.imagenes.length + archivos.length > 8) {
      setError('Puedes agregar hasta 8 fotos por producto.')
      return
    }
    setSubiendo(true)
    setError('')
    setMensaje('')
    try {
      const optimizadas = await Promise.all(archivos.map(optimizarImagen))
      const resultado = await subirImagenesAdmin(token, optimizadas)
      setForm((actual) => {
        const imagenes = [...actual.imagenes, ...resultado.imagenes]
        return {
          ...actual,
          imagenes,
          fotoPrincipal: actual.fotoPrincipal || imagenes[0],
        }
      })
      setMensaje(`${resultado.imagenes.length} ${resultado.imagenes.length === 1 ? 'foto agregada' : 'fotos agregadas'}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubiendo(false)
    }
  }

  const quitarImagen = (url) => {
    setForm((actual) => {
      const imagenes = actual.imagenes.filter((foto) => foto !== url)
      return {
        ...actual,
        imagenes,
        fotoPrincipal: actual.fotoPrincipal === url ? imagenes[0] || '' : actual.fotoPrincipal,
      }
    })
  }

  const moverImagen = (indice, desplazamiento) => {
    const destino = indice + desplazamiento
    if (destino < 0 || destino >= form.imagenes.length) return
    setForm((actual) => {
      const imagenes = [...actual.imagenes]
      ;[imagenes[indice], imagenes[destino]] = [imagenes[destino], imagenes[indice]]
      return { ...actual, imagenes, fotoPrincipal: imagenes[0] }
    })
  }

  const hacerPrincipal = (url) => {
    setForm((actual) => ({
      ...actual,
      imagenes: [url, ...actual.imagenes.filter((foto) => foto !== url)],
      fotoPrincipal: url,
    }))
  }

  const editar = (producto) => {
    setProductoEditando(producto.id)
    setForm({
      ...payloadDesdeProducto(producto),
      categoriaId: String(producto.categoriaId),
      precio: String(producto.precio),
      stock: String(producto.stock),
      porcentajeDescuento: String(producto.porcentajeDescuento || 10),
      precioDescuento: producto.precioDescuento === null ? '' : String(producto.precioDescuento),
    })
    setCategoriaNueva('')
    setMostrarNuevaCategoria(false)
    setError('')
    setMensaje('')
    document.getElementById('product-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const limpiarFormulario = () => {
    setProductoEditando(null)
    setForm({ ...FORMULARIO_VACIO })
    setCategoriaNueva('')
    setMostrarNuevaCategoria(false)
    setError('')
    setMensaje('')
  }

  const guardar = async (event) => {
    event.preventDefault()
    if (!form.imagenes.length) {
      setError('Agrega por lo menos una foto del producto.')
      return
    }
    if (!form.categoriaId) {
      setError('Selecciona una categoría de la tienda.')
      return
    }
    setGuardando(true)
    setError('')
    setMensaje('')
    try {
      const guardado = await guardarProductoAdmin(token, {
        ...form,
        id: productoEditando || undefined,
        categoriaId: Number(form.categoriaId),
        precio: Number(form.precio),
        stock: Number(form.stock),
        porcentajeDescuento: form.tieneDescuento && form.tipoDescuento === 'PORCENTAJE'
          ? Number(form.porcentajeDescuento)
          : null,
        precioDescuento: form.tieneDescuento && form.tipoDescuento === 'PRECIO_FINAL'
          ? Number(form.precioDescuento)
          : null,
      })
      const confirmacion = `«${guardado.nombre}» se guardó correctamente.`
      limpiarFormulario()
      setMensaje(confirmacion)
      setCargando(true)
      setRecarga((valor) => valor + 1)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setGuardando(false)
    }
  }

  const cambiarPublicacion = async (producto) => {
    const publicado = !producto.publicado
    try {
      await guardarProductoAdmin(token, payloadDesdeProducto(producto, publicado))
      setMensaje(`${producto.nombre}: ${publicado ? 'publicado' : 'oculto'}.`)
      setCargando(true)
      setRecarga((valor) => valor + 1)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const eliminar = async (producto) => {
    if (!window.confirm(`¿Eliminar «${producto.nombre}»? Esta acción no se puede deshacer.`)) return
    try {
      await eliminarProductoAdmin(token, producto.id)
      setMensaje('Producto eliminado.')
      setCargando(true)
      setRecarga((valor) => valor + 1)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="admin-section" aria-labelledby="products-title">
      <header className="admin-section__heading">
        <p className="admin-eyebrow">CATÁLOGO</p>
        <h2 id="products-title">Productos</h2>
        <p>Crea, actualiza o pausa productos sin borrar su historial de ventas.</p>
      </header>

      <form className="admin-product-form" id="product-form" onSubmit={guardar}>
        <div className="admin-form-heading">
          <div>
            <p className="admin-eyebrow">{productoEditando ? 'EDITAR' : 'NUEVO'}</p>
            <h3>{productoEditando ? 'Actualizar producto' : 'Agregar producto'}</h3>
          </div>
          {productoEditando && (
            <button className="admin-button admin-button--quiet" onClick={limpiarFormulario} type="button">
              Cancelar edición
            </button>
          )}
        </div>

        <div className="admin-form-grid">
          <label className="admin-field">
            Tienda <span aria-hidden="true">*</span>
            <select
              onChange={(event) => cambiarTiendaFormulario(event.target.value)}
              required
              value={form.tienda}
            >
              {TIENDAS.map((tienda) => <option key={tienda.id} value={tienda.id}>{tienda.nombre}</option>)}
            </select>
          </label>

          <label className="admin-field">
            Categoría <span aria-hidden="true">*</span>
            <select
              onChange={(event) => {
                if (event.target.value === '__CREAR__') {
                  setCategoriaNueva('')
                  setMostrarNuevaCategoria(true)
                } else {
                  actualizarCampo('categoriaId', event.target.value)
                  setMostrarNuevaCategoria(false)
                }
              }}
              required
              value={form.categoriaId}
            >
              <option value="">Selecciona una categoría</option>
              {categoriasFormulario.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>
              ))}
              <option value="__CREAR__">+ Crear nueva categoría</option>
            </select>
          </label>

          {mostrarNuevaCategoria && (
            <div className="admin-inline-category">
              <label className="admin-field">
                Nueva categoría
                <input
                  maxLength={60}
                  onChange={(event) => setCategoriaNueva(event.target.value)}
                  placeholder="Nombre de la categoría"
                  value={categoriaNueva}
                />
              </label>
              <button
                className="admin-button admin-button--secondary"
                disabled={!categoriaNueva.trim()}
                onClick={agregarCategoriaEnFormulario}
                type="button"
              >
                Crear y seleccionar
              </button>
            </div>
          )}

          <label className="admin-field admin-field--wide">
            Nombre del producto <span aria-hidden="true">*</span>
            <input
              maxLength={120}
              onChange={(event) => actualizarCampo('nombre', event.target.value)}
              required
              value={form.nombre}
            />
          </label>

          <fieldset className="admin-field admin-field--wide admin-photo-field">
            <legend>Fotos <span aria-hidden="true">*</span></legend>
            <p>JPG, PNG o WebP · máximo 5 MB por foto · hasta 8 fotos. Se optimizan al subirlas.</p>
            <label className="admin-button admin-button--secondary admin-upload-button">
              {subiendo ? 'Optimizando y subiendo…' : 'Elegir fotos'}
              <input
                accept="image/jpeg,image/png,image/webp"
                disabled={subiendo || form.imagenes.length >= 8}
                multiple
                onChange={seleccionarImagenes}
                type="file"
              />
            </label>
            {form.imagenes.length > 0 && (
              <div className="admin-photo-list">
                {form.imagenes.map((foto, indice) => (
                  <article className="admin-photo-item" key={foto}>
                    <img alt={`Foto ${indice + 1} de ${form.nombre || 'producto'}`} src={foto} />
                    <div className="admin-photo-item__actions">
                      {foto === form.fotoPrincipal ? (
                        <span className="admin-photo-primary">Foto principal</span>
                      ) : (
                        <button className="admin-button admin-button--quiet" onClick={() => hacerPrincipal(foto)} type="button">
                          Hacer principal
                        </button>
                      )}
                      <div>
                        <button
                          aria-label="Mover foto a la izquierda"
                          className="admin-button admin-button--icon"
                          disabled={indice === 0}
                          onClick={() => moverImagen(indice, -1)}
                          type="button"
                        >←</button>
                        <button
                          aria-label="Mover foto a la derecha"
                          className="admin-button admin-button--icon"
                          disabled={indice === form.imagenes.length - 1}
                          onClick={() => moverImagen(indice, 1)}
                          type="button"
                        >→</button>
                        <button
                          aria-label="Eliminar foto"
                          className="admin-button admin-button--danger"
                          onClick={() => quitarImagen(foto)}
                          type="button"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </fieldset>

          <label className="admin-field">
            Precio (Bs) <span aria-hidden="true">*</span>
            <input
              min="0.01"
              onChange={(event) => actualizarCampo('precio', event.target.value)}
              required
              step="0.01"
              type="number"
              value={form.precio}
            />
          </label>

          <label className="admin-field">
            Unidades disponibles <span aria-hidden="true">*</span>
            <input
              min="0"
              onChange={(event) => actualizarCampo('stock', event.target.value)}
              required
              step="1"
              type="number"
              value={form.stock}
            />
          </label>

          <label className="admin-field admin-field--wide">
            Descripción <span className="admin-optional">(opcional)</span>
            <textarea
              maxLength={2000}
              onChange={(event) => actualizarCampo('descripcion', event.target.value)}
              rows={3}
              value={form.descripcion}
            />
          </label>

          <label className="admin-switch admin-field--wide">
            <input
              checked={form.tieneDescuento}
              onChange={(event) => actualizarCampo('tieneDescuento', event.target.checked)}
              role="switch"
              type="checkbox"
            />
            <span className="admin-switch__track" aria-hidden="true" />
            <span>¿Tiene descuento?</span>
          </label>

          {form.tieneDescuento && (
            <div className="admin-discount-fields admin-field--wide">
              <label className="admin-field">
                Tipo de descuento
                <select
                  onChange={(event) => actualizarCampo('tipoDescuento', event.target.value)}
                  value={form.tipoDescuento}
                >
                  <option value="PORCENTAJE">Porcentaje de descuento</option>
                  <option value="PRECIO_FINAL">Precio con descuento</option>
                </select>
              </label>
              {form.tipoDescuento === 'PORCENTAJE' ? (
                <label className="admin-field">
                  Descuento (%)
                  <input
                    max="99"
                    min="1"
                    onChange={(event) => actualizarCampo('porcentajeDescuento', event.target.value)}
                    required
                    type="number"
                    value={form.porcentajeDescuento}
                  />
                </label>
              ) : (
                <label className="admin-field">
                  Precio con descuento (Bs)
                  <input
                    min="0.01"
                    onChange={(event) => actualizarCampo('precioDescuento', event.target.value)}
                    required
                    step="0.01"
                    type="number"
                    value={form.precioDescuento}
                  />
                </label>
              )}
              <p className="admin-live-price" role="status">
                {finalPromocional === null
                  ? 'Ingresa un descuento válido para ver el precio final.'
                  : `Precio final: ${formatoPrecio.format(finalPromocional)}`}
              </p>
            </div>
          )}

          <label className="admin-field">
            Estado de publicación
            <select
              onChange={(event) => actualizarCampo('publicado', event.target.value === 'true')}
              value={String(form.publicado)}
            >
              <option value="true">Publicado</option>
              <option value="false">Oculto</option>
            </select>
          </label>
        </div>

        {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
        {mensaje && <p className="admin-alert admin-alert--success" role="status">{mensaje}</p>}
        <div className="admin-form-footer">
          <button
            className="admin-button admin-button--primary"
            disabled={guardando || subiendo}
            type="submit"
          >
            {guardando ? 'Guardando…' : productoEditando ? 'Guardar cambios' : 'Publicar producto'}
          </button>
        </div>
      </form>

      <section className="admin-product-list" aria-labelledby="product-list-title">
        <div className="admin-list-heading">
          <div>
            <h3 id="product-list-title">Productos registrados</h3>
            <p>{productosVisibles.length} {productosVisibles.length === 1 ? 'producto' : 'productos'}</p>
          </div>
          <div className="admin-list-filters">
            <label className="admin-field admin-field--compact">
              Tienda
              <select onChange={(event) => {
                setCargando(true)
                setError('')
                setFiltroTienda(event.target.value)
                setFiltroCategoria('')
              }} value={filtroTienda}>
                <option value="">Todas las tiendas</option>
                {TIENDAS.map((tienda) => <option key={tienda.id} value={tienda.id}>{tienda.nombre}</option>)}
              </select>
            </label>
            <label className="admin-field admin-field--compact">
              Categoría
              <select onChange={(event) => setFiltroCategoria(event.target.value)} value={filtroCategoria}>
                <option value="">Todas</option>
                {categoriasFiltro.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>
                ))}
              </select>
            </label>
            <label className="admin-field admin-field--compact">
              Buscar
              <input onChange={(event) => setBusqueda(event.target.value)} placeholder="Nombre del producto" value={busqueda} />
            </label>
          </div>
        </div>

        {cargando ? (
          <p className="admin-loading" role="status">Cargando productos…</p>
        ) : productosVisibles.length === 0 ? (
          <p className="admin-empty">No hay productos que coincidan con estos filtros.</p>
        ) : (
          <div className="admin-product-grid">
            {productosVisibles.map((producto) => (
              <article className="admin-product-card" key={producto.id}>
                <div className="admin-product-card__image">
                  {producto.fotoPrincipal
                    ? <img alt="" loading="lazy" src={urlImagen(producto.fotoPrincipal)} />
                    : <span aria-hidden="true">Sin foto</span>}
                  {!producto.publicado && <span className="admin-product-card__hidden">Oculto</span>}
                  {producto.tieneDescuento && <span className="admin-product-card__discount">-{producto.ahorroPorcentaje}%</span>}
                </div>
                <div className="admin-product-card__body">
                  <span className={`admin-store-pill admin-store-pill--${producto.tienda === 'CAJITA_STORE' ? 'cajita' : 'fashion'}`}>
                    {producto.tienda === 'CAJITA_STORE' ? 'Cajita Store' : 'Fashion Store'}
                  </span>
                  <h4>{producto.nombre}</h4>
                  <p>{producto.categoria} · {producto.stock} disponibles</p>
                  <div className="admin-product-card__price">
                    {producto.tieneDescuento && <s>{formatoPrecio.format(producto.precio)}</s>}
                    <strong>{formatoPrecio.format(producto.precioFinal)}</strong>
                  </div>
                  <div className="admin-row-actions">
                    <button className="admin-button admin-button--secondary" onClick={() => editar(producto)} type="button">
                      Editar
                    </button>
                    <button className="admin-button admin-button--quiet" onClick={() => cambiarPublicacion(producto)} type="button">
                      {producto.publicado ? 'Ocultar' : 'Publicar'}
                    </button>
                    <button className="admin-button admin-button--danger" onClick={() => eliminar(producto)} type="button">
                      Eliminar
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}

export default ProductsSection
