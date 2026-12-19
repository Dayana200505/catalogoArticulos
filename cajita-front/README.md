# Catalogo de Fashion Store y Cajita Store

Aplicacion responsive con catalogos independientes, carrito de compras y un panel
administrativo para productos, categorias y pedidos.

## Requisitos

- Node.js compatible con las dependencias del proyecto.
- PostgreSQL disponible para el backend.

## Configuracion

1. En `cajita-backend`, instala dependencias y crea el archivo `.env` a partir de
   `.env.example`.
2. Configura `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` y
   `ADMIN_SESSION_SECRET`. La clave de administrador debe tener al menos 12
   caracteres y el secreto de sesion al menos 32. No publiques estos valores.
3. Antes de migrar una base existente, crea un respaldo. Luego, desde
   `cajita-backend`, ejecuta:

   ```sh
   npx prisma migrate deploy
   npx prisma generate
   ```

4. Inicia el backend con `npm run dev`.
5. En `cajita-front`, instala dependencias y crea `.env` desde `.env.example`.
   Ajusta `VITE_API_URL` si el backend no esta en `http://localhost:3000/api`.
6. Inicia el frontend con `npm run dev`.

Las imagenes nuevas se validan, optimizan en el navegador y se guardan en
`cajita-backend/uploads/`. Esa carpeta no se incluye en Git; conserva su respaldo
al mover o desplegar el backend.

## Uso

- La pantalla inicial permite elegir Fashion Store o Cajita Store. Los filtros,
  categorias y productos se limitan a la tienda seleccionada.
- Desde el catalogo se pueden buscar, filtrar, ordenar, consultar detalles y
  enviar pedidos.
- El acceso administrativo esta disponible desde el catalogo. Las credenciales
  se leen de las variables de entorno del backend.
- El panel incluye resumen, productos, categorias y pedidos con historial de
  estados.

## Verificacion

Desde `cajita-front`:

```sh
npm run lint
npm run build
```

Desde `cajita-backend`:

```sh
npm test
```
