CREATE TYPE "Tienda" AS ENUM ('FASHION_STORE', 'CAJITA_STORE');
ALTER TYPE "EstadoPedido" RENAME TO "EstadoPedido_legacy";
CREATE TYPE "EstadoPedido" AS ENUM (
    'EN_REVISION',
    'ACEPTADO',
    'EMPAQUETADO',
    'ENTREGADO',
    'CANCELADO'
);

ALTER TABLE "Pedido" ALTER COLUMN "estado" DROP DEFAULT;
ALTER TABLE "Pedido"
    ALTER COLUMN "estado" TYPE "EstadoPedido"
    USING (
        CASE "estado"::TEXT
            WHEN 'PENDIENTE' THEN 'EN_REVISION'
            WHEN 'CONFIRMADO' THEN 'ACEPTADO'
            WHEN 'EN_PREPARACION' THEN 'EMPAQUETADO'
            WHEN 'ENVIADO' THEN 'EMPAQUETADO'
            WHEN 'ENTREGADO' THEN 'ENTREGADO'
            WHEN 'CANCELADO' THEN 'CANCELADO'
        END
    )::"EstadoPedido";
ALTER TABLE "Pedido" ALTER COLUMN "estado" SET DEFAULT 'EN_REVISION';
DROP TYPE "EstadoPedido_legacy";

CREATE TABLE "Categoria" (
    "id" SERIAL NOT NULL,
    "tienda" "Tienda" NOT NULL,
    "nombre" TEXT NOT NULL,
    "nombreNormalizado" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Categoria_tienda_nombreNormalizado_key"
    ON "Categoria"("tienda", "nombreNormalizado");
CREATE INDEX "Categoria_tienda_idx" ON "Categoria"("tienda");

INSERT INTO "Categoria" ("tienda", "nombre", "nombreNormalizado")
VALUES
    ('FASHION_STORE', 'Deportiva', 'deportiva'),
    ('FASHION_STORE', 'Hoodies', 'hoodies'),
    ('FASHION_STORE', 'Blusas', 'blusas'),
    ('FASHION_STORE', 'Pantalones', 'pantalones'),
    ('FASHION_STORE', 'Accesorios', 'accesorios'),
    ('FASHION_STORE', 'Ropa', 'ropa'),
    ('CAJITA_STORE', 'Electrónicos', 'electrónicos'),
    ('CAJITA_STORE', 'Cocina', 'cocina'),
    ('CAJITA_STORE', 'Chucherías', 'chucherías'),
    ('CAJITA_STORE', 'Autos', 'autos'),
    ('CAJITA_STORE', 'Cámaras', 'cámaras'),
    ('CAJITA_STORE', 'Otros', 'otros');

INSERT INTO "Categoria" ("tienda", "nombre", "nombreNormalizado")
SELECT DISTINCT ON (LOWER(COALESCE(NULLIF(BTRIM("categoria"), ''), 'Ropa')))
    'FASHION_STORE',
    COALESCE(NULLIF(BTRIM("categoria"), ''), 'Ropa'),
    LOWER(COALESCE(NULLIF(BTRIM("categoria"), ''), 'Ropa'))
FROM "Producto"
ORDER BY LOWER(COALESCE(NULLIF(BTRIM("categoria"), ''), 'Ropa'))
ON CONFLICT ("tienda", "nombreNormalizado") DO NOTHING;

ALTER TABLE "Producto"
    ADD COLUMN "tienda" "Tienda" NOT NULL DEFAULT 'FASHION_STORE',
    ADD COLUMN "categoriaId" INTEGER,
    ADD COLUMN "imagenes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "fotoPrincipal" TEXT,
    ADD COLUMN "tieneDescuento" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "porcentajeDescuento" INTEGER,
    ADD COLUMN "precioDescuento" DECIMAL(10, 2),
    ADD COLUMN "publicado" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Producto"
SET "imagenes" = ARRAY["imagen"], "fotoPrincipal" = "imagen"
WHERE "imagen" IS NOT NULL AND BTRIM("imagen") <> '';

UPDATE "Producto" AS producto
SET "categoriaId" = categoria."id"
FROM "Categoria" AS categoria
WHERE categoria."tienda" = 'FASHION_STORE'
  AND categoria."nombreNormalizado" =
      LOWER(COALESCE(NULLIF(BTRIM(producto."categoria"), ''), 'Ropa'));

ALTER TABLE "Producto" ALTER COLUMN "categoriaId" SET NOT NULL;
ALTER TABLE "Producto"
    ADD CONSTRAINT "Producto_categoriaId_fkey"
    FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Producto"
    ALTER COLUMN "precio" TYPE DECIMAL(10, 2)
    USING ROUND("precio"::NUMERIC, 2)::DECIMAL(10, 2);
ALTER TABLE "Producto"
    ADD CONSTRAINT "Producto_descuento_check"
    CHECK (
        ("tieneDescuento" = false AND "porcentajeDescuento" IS NULL AND "precioDescuento" IS NULL)
        OR
        ("tieneDescuento" = true AND (
            ("porcentajeDescuento" BETWEEN 1 AND 99 AND "precioDescuento" IS NULL)
            OR
            ("porcentajeDescuento" IS NULL AND "precioDescuento" > 0 AND "precioDescuento" < "precio")
        ))
    );
CREATE INDEX "Producto_tienda_publicado_idx" ON "Producto"("tienda", "publicado");
CREATE INDEX "Producto_categoriaId_idx" ON "Producto"("categoriaId");

ALTER TABLE "Pedido"
    ADD COLUMN "tienda" "Tienda" NOT NULL DEFAULT 'FASHION_STORE';
CREATE INDEX "Pedido_tienda_creadoEn_idx" ON "Pedido"("tienda", "creadoEn");

ALTER TABLE "DetallePedido" ADD COLUMN "imagenProducto" TEXT;
UPDATE "DetallePedido" AS detalle
SET "imagenProducto" = producto."imagen"
FROM "Producto" AS producto
WHERE detalle."productoId" = producto."id";
ALTER TABLE "Producto" DROP COLUMN "categoria";
ALTER TABLE "Producto" DROP COLUMN "imagen";

CREATE TABLE "HistorialEstadoPedido" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "estado" "EstadoPedido" NOT NULL,
    "cambiadoPor" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HistorialEstadoPedido_pkey" PRIMARY KEY ("id")
);

INSERT INTO "HistorialEstadoPedido" ("pedidoId", "estado", "cambiadoPor", "creadoEn")
SELECT "id", "estado", 'Migración', "creadoEn"
FROM "Pedido";

CREATE INDEX "HistorialEstadoPedido_pedidoId_creadoEn_idx"
    ON "HistorialEstadoPedido"("pedidoId", "creadoEn");
ALTER TABLE "HistorialEstadoPedido"
    ADD CONSTRAINT "HistorialEstadoPedido_pedidoId_fkey"
    FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
