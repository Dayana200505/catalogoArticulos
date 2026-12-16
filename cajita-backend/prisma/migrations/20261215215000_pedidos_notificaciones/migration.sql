CREATE TYPE "EstadoPedido" AS ENUM (
    'PENDIENTE',
    'CONFIRMADO',
    'EN_PREPARACION',
    'ENVIADO',
    'ENTREGADO',
    'CANCELADO'
);

CREATE TABLE "Pedido" (
    "id" SERIAL NOT NULL,
    "claveIdempotencia" TEXT NOT NULL,
    "nombreCliente" TEXT NOT NULL,
    "correoCliente" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "metodoPago" TEXT NOT NULL,
    "subtotalCentavos" INTEGER NOT NULL,
    "costoEnvioCentavos" INTEGER NOT NULL,
    "totalCentavos" INTEGER NOT NULL,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'PENDIENTE',
    "notificacionCorreoEnviada" BOOLEAN NOT NULL DEFAULT false,
    "errorNotificacionCorreo" TEXT,
    "correoEnviadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DetallePedido" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "nombreProducto" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitarioCentavos" INTEGER NOT NULL,
    "subtotalCentavos" INTEGER NOT NULL,

    CONSTRAINT "DetallePedido_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Pedido_claveIdempotencia_key" ON "Pedido"("claveIdempotencia");
CREATE INDEX "Pedido_creadoEn_idx" ON "Pedido"("creadoEn");
CREATE INDEX "Pedido_estado_idx" ON "Pedido"("estado");
CREATE INDEX "DetallePedido_pedidoId_idx" ON "DetallePedido"("pedidoId");
CREATE INDEX "DetallePedido_productoId_idx" ON "DetallePedido"("productoId");

ALTER TABLE "DetallePedido"
    ADD CONSTRAINT "DetallePedido_pedidoId_fkey"
    FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DetallePedido"
    ADD CONSTRAINT "DetallePedido_productoId_fkey"
    FOREIGN KEY ("productoId") REFERENCES "Producto"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
