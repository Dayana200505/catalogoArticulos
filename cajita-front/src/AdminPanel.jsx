import { useEffect, useState } from 'react'
import logoImage from './assets/fashion-store-logo.png'
import CategoriesSection from './admin/CategoriesSection'
import DashboardSection from './admin/DashboardSection'
import OrdersSection from './admin/OrdersSection'
import ProductsSection from './admin/ProductsSection'
import { iniciarSesionAdmin, obtenerResumenAdmin } from './services/adminService'
import './AdminPanel.css'

const SECCIONES = [
  { id: 'resumen', etiqueta: 'Resumen', icono: '▦' },
  { id: 'productos', etiqueta: 'Productos', icono: '▧' },
  { id: 'categorias', etiqueta: 'Categorías', icono: '◇' },
  { id: 'pedidos', etiqueta: 'Pedidos', icono: '▤' },
]

function AdminPanel() {
  const [usuario, setUsuario] = useState('')
  const [contraseña, setContraseña] = useState('')
  const [token, setToken] = useState(() => sessionStorage.getItem('admin-session') || '')
  const [autenticado, setAutenticado] = useState(false)
  const [verificando, setVerificando] = useState(Boolean(token))
  const [seccion, setSeccion] = useState('resumen')
  const [estadoPedidoInicial, setEstadoPedidoInicial] = useState('')
  const [ingresando, setIngresando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token || autenticado) return undefined
    let activo = true
    obtenerResumenAdmin(token)
      .then(() => {
        if (activo) setAutenticado(true)
      })
      .catch((requestError) => {
        if (activo) {
          sessionStorage.removeItem('admin-session')
          setToken('')
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (activo) setVerificando(false)
      })
    return () => {
      activo = false
    }
  }, [autenticado, token])

  const iniciarSesion = async (event) => {
    event.preventDefault()
    setIngresando(true)
    setError('')
    try {
      const resultado = await iniciarSesionAdmin(usuario.trim(), contraseña)
      sessionStorage.setItem('admin-session', resultado.token)
      setToken(resultado.token)
      setAutenticado(true)
      setSeccion('resumen')
      setContraseña('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIngresando(false)
    }
  }

  const cerrarSesion = () => {
    sessionStorage.removeItem('admin-session')
    setToken('')
    setAutenticado(false)
    setContraseña('')
    setUsuario('')
  }

  const abrirPedidos = (estado) => {
    setEstadoPedidoInicial(estado)
    setSeccion('pedidos')
  }

  if (verificando) {
    return <main className="admin-login-page"><p role="status">Comprobando sesión…</p></main>
  }

  if (!autenticado) {
    return (
      <main className="admin-login-page">
        <a className="admin-login-brand" href="/" aria-label="Volver a la página principal">
          <img alt="" src={logoImage} />
        </a>
        <form className="admin-login-card" onSubmit={iniciarSesion}>
          <p className="admin-eyebrow">PANEL PRIVADO</p>
          <h1>Hola de nuevo</h1>
          <p>Inicia sesión para administrar tus tiendas y pedidos.</p>
          <label className="admin-field">
            Usuario
            <input
              autoComplete="username"
              onChange={(event) => setUsuario(event.target.value)}
              required
              value={usuario}
            />
          </label>
          <label className="admin-field">
            Contraseña
            <input
              autoComplete="current-password"
              onChange={(event) => setContraseña(event.target.value)}
              required
              type="password"
              value={contraseña}
            />
          </label>
          {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
          <button className="admin-button admin-button--primary admin-login-submit" disabled={ingresando} type="submit">
            {ingresando ? 'Verificando…' : 'Iniciar sesión'}
          </button>
          <a className="admin-login-back" href="/">← Volver a las tiendas</a>
        </form>
      </main>
    )
  }

  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <a className="admin-sidebar__brand" href="/" aria-label="Volver a las tiendas">
          <img alt="" src={logoImage} />
          <span>Administración</span>
        </a>
        <nav className="admin-sidebar__nav" aria-label="Secciones de administración">
          {SECCIONES.map((opcion) => (
            <button
              aria-current={seccion === opcion.id ? 'page' : undefined}
              className={seccion === opcion.id ? 'admin-nav-item admin-nav-item--active' : 'admin-nav-item'}
              key={opcion.id}
              onClick={() => {
                setSeccion(opcion.id)
                if (opcion.id === 'pedidos') setEstadoPedidoInicial('')
              }}
              type="button"
            >
              <span aria-hidden="true">{opcion.icono}</span>
              {opcion.etiqueta}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar__footer">
          <a href="/">← Ir a las tiendas</a>
          <button onClick={cerrarSesion} type="button">Cerrar sesión</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">FASHION STORE · CAJITA STORE</p>
            <h1>{SECCIONES.find((opcion) => opcion.id === seccion)?.etiqueta}</h1>
          </div>
          <span className="admin-user-indicator"><span aria-hidden="true">●</span> Sesión segura</span>
        </header>
        {seccion === 'resumen' && <DashboardSection token={token} onVerPedidos={abrirPedidos} />}
        {seccion === 'productos' && <ProductsSection token={token} />}
        {seccion === 'categorias' && <CategoriesSection token={token} />}
        {seccion === 'pedidos' && (
          <OrdersSection
            estadoInicial={estadoPedidoInicial}
            key={estadoPedidoInicial}
            token={token}
          />
        )}
      </main>
    </div>
  )
}

export default AdminPanel
