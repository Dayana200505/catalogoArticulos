import { useEffect, useState } from 'react'
import {
  eliminarCategoriaAdmin,
  guardarCategoriaAdmin,
  obtenerCategoriasAdmin,
} from '../services/adminService'

const TIENDAS = [
  { id: 'FASHION_STORE', nombre: 'Fashion Store' },
  { id: 'CAJITA_STORE', nombre: 'Cajita Store' },
]

function CategoriesSection({ token }) {
  const [tienda, setTienda] = useState('FASHION_STORE')
  const [categorias, setCategorias] = useState([])
  const [nombre, setNombre] = useState('')
  const [editando, setEditando] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let activa = true
    obtenerCategoriasAdmin(token, { tienda })
      .then((items) => {
        if (activa) {
          setCategorias(items)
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
  }, [recarga, tienda, token])

  const guardar = async (event) => {
    event.preventDefault()
    setGuardando(true)
    setError('')
    setMensaje('')
    try {
      await guardarCategoriaAdmin(token, {
        id: editando,
        tienda,
        nombre,
      })
      setNombre('')
      setEditando(null)
      setMensaje(editando ? 'Categoría actualizada.' : 'Categoría creada.')
      setCargando(true)
      setRecarga((valor) => valor + 1)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setGuardando(false)
    }
  }

  const editar = (categoria) => {
    setEditando(categoria.id)
    setNombre(categoria.nombre)
    setError('')
    setMensaje('')
  }

  const eliminar = async (categoria) => {
    if (!window.confirm(`¿Eliminar la categoría «${categoria.nombre}»?`)) {
      return
    }
    setError('')
    setMensaje('')
    try {
      await eliminarCategoriaAdmin(token, categoria.id)
      setMensaje('Categoría eliminada.')
      setCargando(true)
      setRecarga((valor) => valor + 1)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <section className="admin-section" aria-labelledby="categories-title">
      <header className="admin-section__heading">
        <p className="admin-eyebrow">ORGANIZA EL CATÁLOGO</p>
        <h2 id="categories-title">Categorías</h2>
        <p>Cada tienda administra sus propias categorías.</p>
      </header>

      <div className="admin-toolbar">
        <label className="admin-field admin-field--compact">
          Tienda
          <select onChange={(event) => {
            setCargando(true)
            setError('')
            setEditando(null)
            setNombre('')
            setTienda(event.target.value)
          }} value={tienda}>
            {TIENDAS.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
          </select>
        </label>
      </div>

      <form className="admin-inline-form" onSubmit={guardar}>
        <label className="admin-field">
          {editando ? 'Editar categoría' : 'Nombre de la nueva categoría'}
          <input
            maxLength={60}
            onChange={(event) => setNombre(event.target.value)}
            placeholder="Ej. Accesorios para el hogar"
            required
            value={nombre}
          />
        </label>
        <div className="admin-inline-form__actions">
          <button className="admin-button admin-button--primary" disabled={guardando} type="submit">
            {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear categoría'}
          </button>
          {editando && (
            <button
              className="admin-button admin-button--quiet"
              onClick={() => {
                setEditando(null)
                setNombre('')
              }}
              type="button"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {mensaje && <p className="admin-alert admin-alert--success" role="status">{mensaje}</p>}

      {cargando ? (
        <p className="admin-loading" role="status">Cargando categorías…</p>
      ) : categorias.length === 0 ? (
        <p className="admin-empty">Aún no hay categorías en esta tienda.</p>
      ) : (
        <div className="admin-category-list">
          {categorias.map((categoria) => (
            <article className="admin-category-row" key={categoria.id}>
              <div>
                <h3>{categoria.nombre}</h3>
                <p>{categoria._count.productos} {categoria._count.productos === 1 ? 'producto' : 'productos'}</p>
              </div>
              <div className="admin-row-actions">
                <button className="admin-button admin-button--quiet" onClick={() => editar(categoria)} type="button">
                  Editar
                </button>
                <button
                  className="admin-button admin-button--danger"
                  onClick={() => eliminar(categoria)}
                  type="button"
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default CategoriesSection
