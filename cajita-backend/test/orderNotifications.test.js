const test = require("node:test");
const assert = require("node:assert/strict");
const {
    crearEnlaceWhatsAppCliente,
    crearMensajeWhatsAppCliente,
    normalizarNumeroWhatsApp,
} = require("../src/services/orderFormatting");
const { validarCompra } = require("../src/services/orderService");

const pedido = {
    id: 42,
    tienda: "FASHION_STORE",
    nombreCliente: "Ana Cliente",
    telefono: "+591 70 123 456",
    direccion: "Calle de las Flores 12",
    metodoPago: "QR BNB",
    subtotalCentavos: 25000,
    costoEnvioCentavos: 9900,
    totalCentavos: 34900,
    estado: "EN_REVISION",
    creadoEn: "2026-12-15T19:00:00.000Z",
    detalles: [{
        nombreProducto: "Hoodie rosa",
        cantidad: 2,
        precioUnitarioCentavos: 12500,
        subtotalCentavos: 25000,
    }],
};

test("el WhatsApp del vendedor abre al cliente con su confirmación completa", () => {
    process.env.WHATSAPP_GROUP_URL =
        "https://chat.whatsapp.com/LITN3PqMdDOJJGMaFfQ1Su?s=sw&p=a&mlu=4&ilr=4";
    const mensaje = crearMensajeWhatsAppCliente(pedido, "59174361988");
    const enlace = crearEnlaceWhatsAppCliente(pedido, "591", "59174361988");

    assert.match(mensaje, /Hola Ana Cliente/);
    assert.match(mensaje, /Detalle del pedido #42/);
    assert.match(mensaje, /Teléfono de contacto: \+591 70 123 456/);
    assert.match(mensaje, /Hoodie rosa \| Cantidad: 2/);
    assert.match(mensaje, /Subtotal:/);
    assert.match(mensaje, /Envío:/);
    assert.match(mensaje, /Total:/);
    assert.match(mensaje, /Calle de las Flores 12/);
    assert.match(mensaje, /WhatsApp de la tienda: \+59174361988/);
    assert.match(mensaje, /encuesta para coordinar entregas/);
    assert.match(mensaje, /chat\.whatsapp\.com\/LITN3PqMdDOJJGMaFfQ1Su/);
    assert.match(mensaje, /pendiente de verificación manual/);
    assert.match(enlace, /^https:\/\/wa\.me\/59170123456\?text=/);
    assert.ok(decodeURIComponent(enlace.split("?text=")[1]).includes("Detalle del pedido #42"));
    assert.equal(normalizarNumeroWhatsApp("74361988", "591"), "59174361988");
    assert.equal(normalizarNumeroWhatsApp("123", "591"), null);
});

test("la validación exige declarar el pago QR y rechaza identificadores arbitrarios", () => {
    const claveIdempotencia = "32b37dda-1f93-4aeb-ae2b-6e63a42113d9";
    const compraValida = {
        claveIdempotencia,
        cliente: {
            nombre: "Ana",
            telefono: "74361988",
            direccion: "Calle 12",
            metodoPago: "QR BNB",
        },
        pagoDeclarado: true,
        totalCotizadoCentavos: 34900,
        tienda: "FASHION_STORE",
        productos: [{ productoId: 1, cantidad: 2, precio: 0.01 }],
    };

    assert.equal(validarCompra(compraValida).productos[0].cantidad, 2);
    assert.equal(validarCompra(compraValida).productos[0].precio, undefined);
    assert.equal(validarCompra(compraValida).telefono, "74361988");
    assert.equal(validarCompra(compraValida).pagoDeclarado, true);
    assert.equal(validarCompra(compraValida).tienda, "FASHION_STORE");
    assert.throws(
        () => validarCompra({ ...compraValida, pagoDeclarado: false }),
        /Confirma que realizaste el pago QR/,
    );
    assert.throws(() => validarCompra({ ...compraValida, claveIdempotencia: "repetir" }), /clave de compra/);
    assert.throws(() => validarCompra({ ...compraValida, tienda: "OTRA" }), /tienda válida/);
    assert.throws(() => validarCompra({
        ...compraValida,
        productos: [{ productoId: 1, cantidad: 2 }, { productoId: 1, cantidad: 1 }],
    }), /duplicados/);
});
