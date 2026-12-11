esto es un catalogo

## Backend y catálogo

El backend de Express está en `cajita-backend` y el frontend de React está en
`cajita-front`. El frontend consulta los productos en
`http://localhost:3000/api/productos`.

### Preparar PostgreSQL

1. Crea una base de datos PostgreSQL llamada `catalogo_articulos`.
2. Copia `cajita-backend/.env.example` a `cajita-backend/.env`.
3. En `.env`, configura `DATABASE_URL` con la contraseña y los datos de tu
   instalación local de PostgreSQL. No compartas ni subas ese archivo.

### Instalar y arrancar

En una terminal:

```powershell
cd cajita-backend
npm install
npx prisma migrate dev --name inicial
npm run dev
```

En otra terminal, inicia React:

```powershell
cd cajita-front
npm install
npm run dev
```

El catálogo mostrará los productos guardados en la base de datos. Para apuntar
a otra URL del backend, define `VITE_API_URL` en el entorno del frontend (por
ejemplo, `http://localhost:3000/api`).