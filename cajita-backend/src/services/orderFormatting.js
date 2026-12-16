const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
});

function moneda(centavos) {
    return formatoMoneda.format(centavos / 100);
}

function crearFechaPedido(pedido) {
    return new Intl.DateTimeFormat("es-BO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/La_Paz",
    }).format(new Date(pedido.creadoEn));
}

function crearMensajeWhatsAppCliente(pedido, numeroVendedor = process.env.SELLER_WHATSAPP) {
    const vendedor = (numeroVendedor || "").replace(/\D/g, "");
    const lineasProductos = pedido.detalles.map((detalle) =>
        `- ${detalle.nombreProducto} | Cantidad: ${detalle.cantidad} | ` +
        `Precio unitario: ${moneda(detalle.precioUnitarioCentavos)} | ` +
        `Subtotal: ${moneda(detalle.subtotalCentavos)}`
    );

    return [
        `Hola ${pedido.nombreCliente}, gracias por tu compra en Fashion Store.`,
        "",
        `Detalle del pedido #${pedido.id}`,
        ...lineasProductos,
        `Subtotal: ${moneda(pedido.subtotalCentavos)}`,
        `Envío: ${moneda(pedido.costoEnvioCentavos)}`,
        `Total: ${moneda(pedido.totalCentavos)}`,
        `Dirección de entrega: ${pedido.direccion}`,
        `Método de pago: ${pedido.metodoPago}`,
        `Estado: ${pedido.estado.replace(/_/g, " ")}`,
        `Fecha y hora: ${crearFechaPedido(pedido)}`,
        vendedor ? `WhatsApp de la tienda: +${vendedor}` : null,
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
};
