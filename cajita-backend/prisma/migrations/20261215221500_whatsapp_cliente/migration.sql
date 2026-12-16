ALTER TABLE "Pedido"
    ALTER COLUMN "correoCliente" DROP NOT NULL;

ALTER TABLE "Pedido"
    DROP COLUMN "notificacionCorreoEnviada",
    DROP COLUMN "errorNotificacionCorreo",
    DROP COLUMN "correoEnviadoEn";
