const prisma = require("../prisma");
const {
    crearEnlaceWhatsAppCliente,
    obtenerEnlaceGrupoWhatsApp,
} = require("../services/orderFormatting");
const {
    actualizarEstadoPedido: guardarEstadoPedido,
    crearPedido,
    cotizarCompra,
    ErrorPedido,
    pedidoCompleto,
} = require("../services/orderService");

const ESTADOS_VALIDOS = new Set([
    "PENDIENTE",
    "CONFIRMADO",
    "EN_PREPARACION",
    "ENVIADO",
    "ENTREGADO",
    "CANCELADO",
]);

function respuestaPedido(pedido) {
    const pedidoSinCorreo = { ...pedido };
    delete pedidoSinCorreo.correoCliente;

    return {
        ...pedidoSinCorreo,
        enlaceWhatsAppCliente: crearEnlaceWhatsAppCliente(pedido),
        enlaceGrupoWhatsApp: obtenerEnlaceGrupoWhatsApp(),
    };
}

async function obtenerCotizacion(req, res) {
    try {
        const cotizacion = await cotizarCompra(req.body?.productos);
        return res.json(cotizacion);
    } catch (error) {
        if (error instanceof ErrorPedido) {
            return res.status(error.status).json({ error: error.message });
        }
        console.error("Error al calcular la cotización:", error);
        return res.status(500).json({ error: "No se pudo calcular el total del pedido." });
    }
}

async function registrarPedido(req, res) {
    try {
        const resultado = await crearPedido(req.body);

        return res.status(resultado.duplicado ? 200 : 201).json({
            pedido: respuestaPedido(resultado.pedido),
        });
    } catch (error) {
        if (error instanceof ErrorPedido) {
            return res.status(error.status).json({ error: error.message });
        }
        if (error.code === "P2002" && req.body?.claveIdempotencia) {
            const pedido = await prisma.pedido.findUnique({
                where: { claveIdempotencia: req.body.claveIdempotencia },
                include: pedidoCompleto,
            });
            if (pedido) {
                return res.status(200).json({ pedido: respuestaPedido(pedido) });
            }
        }
        console.error("Error al registrar el pedido:", error);
        return res.status(500).json({ error: "No se pudo registrar la compra. Inténtalo nuevamente." });
    }
}

async function listarPedidos(req, res) {
    try {
        const pedidos = await prisma.pedido.findMany({
            orderBy: { creadoEn: "desc" },
            include: pedidoCompleto,
        });
        return res.json(pedidos.map(respuestaPedido));
    } catch (error) {
        console.error("Error al obtener los pedidos:", error);
        return res.status(500).json({ error: "No se pudieron obtener los pedidos." });
    }
}

async function actualizarEstado(req, res) {
    const estado = req.body?.estado;
    if (!ESTADOS_VALIDOS.has(estado)) {
        return res.status(400).json({ error: "El estado del pedido no es válido." });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ error: "El número de pedido no es válido." });
    }

    try {
        const pedido = await guardarEstadoPedido(id, estado);
        if (!pedido) {
            return res.status(404).json({ error: "No se encontró el pedido." });
        }
        return res.json(respuestaPedido(pedido));
    } catch (error) {
        if (error instanceof ErrorPedido) {
            return res.status(error.status).json({ error: error.message });
        }
        console.error("Error al actualizar el estado del pedido:", error);
        return res.status(500).json({ error: "No se pudo actualizar el pedido." });
    }
}

module.exports = {
    actualizarEstado,
    listarPedidos,
    obtenerCotizacion,
    registrarPedido,
};
