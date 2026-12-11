import { useEffect, useState } from 'react'
import { obtenerProductos } from './services/productoService'
import './App.css'

const formatoPrecio = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})

function App() {
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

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

  return (
    <main className="catalog">
      <header className="catalog__header">
        <p className="catalog__eyebrow">CATÁLOGO</p>
        <h1>Encuentra tus favoritos</h1>
        <p className="catalog__intro">
          Explora los productos disponibles en nuestra tienda.
        </p>
      </header>

      <section className="products" aria-labelledby="products-heading">
        <div className="products__heading">
          <h2 id="products-heading">Productos</h2>
          {!cargando && !error && (
            <span>{productos.length} productos</span>
          )}
        </div>

        {cargando && <p className="products__message">Cargando productos...</p>}

        {error && (
          <p className="products__message products__message--error" role="alert">
            {error}. Verifica que el backend y la base de datos estén disponibles.
          </p>
        )}

        {!cargando && !error && productos.length === 0 && (
          <p className="products__message">
            Aún no hay productos en el catálogo.
          </p>
        )}

        {!cargando && !error && productos.length > 0 && (
          <ul className="products__grid">
            {productos.map((producto) => (
              <li className="product-card" key={producto.id}>
                {producto.imagen ? (
                  <img
                    className="product-card__image"
                    src={producto.imagen}
                    alt={producto.nombre}
                  />
                ) : (
                  <div className="product-card__placeholder" aria-hidden="true">
                    Sin imagen
                  </div>
                )}
                <div className="product-card__details">
                  {producto.categoria && (
                    <p className="product-card__category">{producto.categoria}</p>
                  )}
                  <h3>{producto.nombre}</h3>
                  {producto.descripcion && <p>{producto.descripcion}</p>}
                  <p className="product-card__price">
                    {formatoPrecio.format(producto.precio)}
                  </p>
                  <p className="product-card__stock">
                    {producto.stock > 0
                      ? `${producto.stock} disponibles`
                      : 'Agotado'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
