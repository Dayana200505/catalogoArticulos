const formatoMoneda = new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: "BOB",
});

function moneda(centavos) {
    return formatoMoneda.format(centavos / 100);
}

function obtenerEnlaceGrupoWhatsApp() {
    const enlace = process.env.WHATSAPP_GROUP_URL;
    if (!enlace) {
        throw new Error("Falta configurar WHATSAPP_GROUP_URL.");
    }

    const url = new URL(enlace);
    if (url.protocol !== "https:" || url.hostname !== "chat.whatsapp.com") {
        throw new Error("WHATSAPP_GROUP_URL debe ser un enlace válido de chat.whatsapp.com.");
    }
    return url.toString();
}

function crearFechaPedido(pedido) {
    return new Intl.DateTimeFormat("es-BO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/La_Paz",
    }).format(new Date(pedido.creadoEn));
}

function nombreTienda(tienda) {
    return tienda === "CAJITA_STORE" ? "Cajita Store" : "Fashion Store";
}

function crearMensajeWhatsAppCliente(pedido, numeroVendedor = process.env.SELLER_WHATSAPP) {
    const vendedor = (numeroVendedor || "").replace(/\D/g, "");
    const lineasProductos = pedido.detalles.map((detalle) =>
        `- ${detalle.nombreProducto} | Cantidad: ${detalle.cantidad} | ` +
        `Precio unitario: ${moneda(detalle.precioUnitarioCentavos)} | ` +
        `Subtotal: ${moneda(detalle.subtotalCentavos)}`
    );

    return [
        `Hola ${pedido.nombreCliente}, gracias por tu compra en ${nombreTienda(pedido.tienda)}.`,
        "",
        `Detalle del pedido #${pedido.id}`,
        `Teléfono de contacto: ${pedido.telefono}`,
        ...lineasProductos,
        `Subtotal: ${moneda(pedido.subtotalCentavos)}`,
        `Envío: ${moneda(pedido.costoEnvioCentavos)}`,
        `Total: ${moneda(pedido.totalCentavos)}`,
        `Dirección de entrega: ${pedido.direccion}`,
        `Método de pago: ${pedido.metodoPago}`,
        `Estado del pedido: ${pedido.estado.replace(/_/g, " ")}`,
        pedido.estado === "EN_REVISION"
            ? "El pago QR está pendiente de verificación manual por la tienda."
            : null,
        `Fecha y hora: ${crearFechaPedido(pedido)}`,
        vendedor ? `WhatsApp de la tienda: +${vendedor}` : null,
        `Abre este enlace para unirte a nuestro grupo de WhatsApp: ${obtenerEnlaceGrupoWhatsApp()}. Allí enviaremos una encuesta para coordinar entregas y novedades.`,
        "",
        "Si tienes dudas, responde a este mensaje. ¡Gracias por elegirnos!",
    ].filter((linea) => linea !== null).join("\n");
}

function normalizarNumeroWhatsApp(telefono, prefijoPais = process.env.WHATSAPP_COUNTRY_CODE) {
    if (typeof telefono !== "string") {
        return null;
    }

    let numero = telefono.replace(/\D/g, "");
    const prefijo = (prefijoPais || "").replace(/\D/g, "");
    if (telefono.trim().startsWith("00")) {
        numero = numero.slice(2);
    } else if (!telefono.trim().startsWith("+") && prefijo && !numero.startsWith(prefijo)) {
        numero = `${prefijo}${numero}`;
    }

    return /^\d{8,15}$/.test(numero) ? numero : null;
}

function crearEnlaceWhatsAppCliente(
    pedido,
    prefijoPais = process.env.WHATSAPP_COUNTRY_CODE,
    numeroVendedor = process.env.SELLER_WHATSAPP,
) {
    const numero = normalizarNumeroWhatsApp(pedido.telefono, prefijoPais);
    if (!numero) {
        return null;
    }

    return `https://wa.me/${numero}?text=${encodeURIComponent(
        crearMensajeWhatsAppCliente(pedido, numeroVendedor),
    )}`;
}

module.exports = {
    crearEnlaceWhatsAppCliente,
    crearMensajeWhatsAppCliente,
    moneda,
    normalizarNumeroWhatsApp,
    obtenerEnlaceGrupoWhatsApp,
};
