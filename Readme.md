Fashion Store: catálogo, compras y notificaciones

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

## Pedidos y confirmaciones por WhatsApp

El checkout registra los pedidos en PostgreSQL. El servidor obtiene los precios
vigentes del catálogo para cotizar el total, calcula el envío con
`SHIPPING_COST` (en bolivianos; por defecto es `0`) y vuelve a validar el importe
antes de guardar. Reserva las existencias en la misma transacción. Si el total
cambió después de la cotización, pide revisar el nuevo importe antes de pagar.
Una clave de idempotencia evita registrar dos veces una misma solicitud.
El único método de pago es el QR de BNB. El servidor no procesa ni verifica
transferencias: el cliente declara el pago y el pedido queda pendiente hasta que
el vendedor compruebe el abono manualmente.
El checkout no pide correo ni envía mensajes por email. Los correos de pedidos
anteriores se conservan en la base de datos por compatibilidad, pero no se
muestran en la tienda ni en la API.

1. Copia `cajita-backend/.env.example` a `cajita-backend/.env` y configura
   `DATABASE_URL`, `SELLER_WHATSAPP`, `WHATSAPP_COUNTRY_CODE`,
   `WHATSAPP_GROUP_URL`,
   `ADMIN_API_TOKEN`, `SHIPPING_COST` y `FRONTEND_URL`. Para el vendedor de
   esta tienda se usa `SELLER_WHATSAPP=59174361988` y
   `WHATSAPP_COUNTRY_CODE=591`. No subas el archivo `.env` ni compartas sus
   secretos.
2. El checkout muestra el QR BNB y calcula el total exacto en Bs, incluido el
   envío. El cliente paga y declara haber realizado el pago; el pedido queda
   pendiente hasta que el vendedor compruebe el abono manualmente en BNB.
3. Desde `/admin`, el vendedor abre el chat del número proporcionado por el
   cliente con el detalle del pedido preparado. WhatsApp usa la cuenta iniciada
   en ese dispositivo: el vendedor debe revisar y pulsar **Enviar**. El mensaje
   invita al cliente al grupo donde se compartirán encuestas de entrega y
   novedades. No hay envío automático ni API de WhatsApp.
4. Genera un token administrativo largo y aleatorio, por ejemplo con
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
   y asígnalo a `ADMIN_API_TOKEN`. El mismo token se introduce en `/admin`;
   las rutas de pedidos administrativos requieren ese token.
5. Aplica las migraciones desde `cajita-backend`:

   ```powershell
   npx prisma migrate dev
   npm run dev
   ```

6. Inicia React desde `cajita-front` con `npm run dev`. Agrega prendas al
   carrito, escanea el QR, paga el total exacto y completa nombre, teléfono y
   dirección. Tras marcar la declaración de pago puede registrar el pedido. En
   `/admin`, el vendedor consulta los pedidos, verifica el abono, cambia el
   estado y prepara el mensaje completo de WhatsApp dirigido al cliente.

El panel no crea usuarios: el acceso se protege con el token compartido del
backend. Para desplegar el frontend en otro dominio, configura `FRONTEND_URL`
con su URL de origen y `VITE_API_URL` en el entorno de compilación de Vite.

Las pruebas unitarias del backend se ejecutan con `npm test`; el frontend se
valida con `npm run lint` y `npm run build`.