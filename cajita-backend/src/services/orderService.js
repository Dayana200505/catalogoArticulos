const prisma = require("../prisma");

const METODOS_PAGO = ["QR BNB"];
const CLAVE_IDEMPOTENCIA = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TIENDAS_VALIDAS = new Set(["FASHION_STORE", "CAJITA_STORE"]);
const ESTADOS_OPERATIVOS = new Set(["EN_REVISION", "ACEPTADO", "EMPAQUETADO", "ENTREGADO"]);
const pedidoCompleto = {
    detalles: { orderBy: { id: "asc" } },
    historialEstados: { orderBy: { creadoEn: "asc" } },
};

class ErrorPedido extends Error {
    constructor(mensaje, estado = 400) {
        super(mensaje);
        this.status = estado;
    }
}

function validarTexto(valor, campo, maximo) {
    if (typeof valor !== "string" || !valor.trim() || valor.trim().length > maximo) {
        throw new ErrorPedido(`El campo ${campo} es obligatorio y no debe superar ${maximo} caracteres.`);
    }
    return valor.trim();
}

function validarCompra(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        throw new ErrorPedido("Los datos del pedido no son válidos.");
    }
    const {
        cliente,
        productos,
        claveIdempotencia,
        pagoDeclarado,
        totalCotizadoCentavos,
        tienda,
    } = datos;
    if (!TIENDAS_VALIDAS.has(tienda)) {
        throw new ErrorPedido("Selecciona una tienda válida.");
    }
    if (typeof claveIdempotencia !== "string" || !CLAVE_IDEMPOTENCIA.test(claveIdempotencia)) {
        throw new ErrorPedido("La clave de compra no es válida.");
    }
    if (!cliente || typeof cliente !== "object" || Array.isArray(cliente)) {
        throw new ErrorPedido("Completa los datos del cliente.");
    }
    if (pagoDeclarado !== true) {
        throw new ErrorPedido("Confirma que realizaste el pago QR antes de enviar el pedido.");
    }
    if (!Number.isSafeInteger(totalCotizadoCentavos) || totalCotizadoCentavos < 0) {
        throw new ErrorPedido("La cotización del pedido no es válida.");
    }
    const nombreCliente = validarTexto(cliente.nombre, "nombre", 120);
    const telefono = validarTexto(cliente.telefono, "teléfono", 30);
    if (!/^[+\d\s().-]{7,30}$/.test(telefono)) {
        throw new ErrorPedido("Ingresa un teléfono válido.");
    }
    const direccion = validarTexto(cliente.direccion, "dirección", 500);
    const metodoPago = validarTexto(cliente.metodoPago, "método de pago", 40);
    if (!METODOS_PAGO.includes(metodoPago)) {
        throw new ErrorPedido("Selecciona un método de pago disponible.");
    }
    const lineas = validarLineasProductos(productos);

    return {
        claveIdempotencia,
        nombreCliente,
        telefono,
        direccion,
        metodoPago,
        pagoDeclarado,
        totalCotizadoCentavos,
        tienda,
        productos: lineas,
    };
}

function validarLineasProductos(productos) {
    if (!Array.isArray(productos) || productos.length < 1 || productos.length > 50) {
        throw new ErrorPedido("El pedido debe incluir entre 1 y 50 productos.");
    }

    const vistos = new Set();
    return productos.map((linea) => {
        if (!linea || !Number.isSafeInteger(linea.productoId) || linea.productoId < 1 ||
            !Number.isSafeInteger(linea.cantidad) || linea.cantidad < 1 || linea.cantidad > 99) {
            throw new ErrorPedido("Hay productos o cantidades no válidos.");
        }
        if (vistos.has(linea.productoId)) {
            throw new ErrorPedido("El carrito contiene productos duplicados.");
        }
        vistos.add(linea.productoId);
        return { productoId: linea.productoId, cantidad: linea.cantidad };
    });
}

function obtenerCostoEnvioCentavos() {
    const costo = Number(process.env.SHIPPING_COST || 0);
    if (!Number.isFinite(costo) || costo < 0 || !Number.isSafeInteger(Math.round(costo * 100))) {
        throw new Error("SHIPPING_COST debe ser un importe válido y no negativo.");
    }
    return Math.round(costo * 100);
}

function obtenerPrecioUnitarioCentavos(producto) {
    const precio = Number(producto.precio);
    if (!Number.isFinite(precio) || precio < 0) {
        throw new Error("El catálogo contiene un precio no válido.");
    }
    if (!producto.tieneDescuento) {
        return Math.round(precio * 100);
    }
    if (producto.porcentajeDescuento) {
        return Math.round(precio * 100 * (100 - producto.porcentajeDescuento) / 100);
    }
    const precioDescuento = Number(producto.precioDescuento);
    if (!Number.isFinite(precioDescuento) || precioDescuento <= 0 || precioDescuento >= precio) {
        throw new Error("El catálogo contiene un descuento no válido.");
    }
    return Math.round(precioDescuento * 100);
}

async function cotizarCompra(productos, tienda) {
    const lineas = validarLineasProductos(productos);
    if (!TIENDAS_VALIDAS.has(tienda)) {
        throw new ErrorPedido("Selecciona una tienda válida.");
    }
    const catalogo = await prisma.producto.findMany({
        where: {
            id: { in: lineas.map((linea) => linea.productoId) },
            tienda,
            publicado: true,
        },
    });
    const porId = new Map(catalogo.map((producto) => [producto.id, producto]));
    const detalles = lineas.map((linea) => {
        const producto = porId.get(linea.productoId);
        if (!producto) {
            throw new ErrorPedido("Uno de los productos no pertenece a esta tienda o ya no está publicado.", 409);
        }
        if (producto.stock < linea.cantidad) {
            throw new ErrorPedido(`No hay existencias suficientes de ${producto.nombre}.`, 409);
        }
        const precioUnitarioCentavos = obtenerPrecioUnitarioCentavos(producto);
        return {
            productoId: linea.productoId,
            nombreProducto: producto.nombre,
            imagenProducto: producto.fotoPrincipal,
            cantidad: linea.cantidad,
            precioUnitarioCentavos,
            subtotalCentavos: precioUnitarioCentavos * linea.cantidad,
        };
    });
    const subtotalCentavos = detalles.reduce((suma, detalle) => suma + detalle.subtotalCentavos, 0);
    const costoEnvioCentavos = obtenerCostoEnvioCentavos();
    const totalCentavos = subtotalCentavos + costoEnvioCentavos;
    if (!Number.isSafeInteger(subtotalCentavos) || !Number.isSafeInteger(totalCentavos)) {
        throw new ErrorPedido("El importe del pedido supera el límite permitido.");
    }

    return { tienda, subtotalCentavos, costoEnvioCentavos, totalCentavos, detalles };
}

async function crearPedido(datos) {
    const compra = validarCompra(datos);
    const previo = await prisma.pedido.findUnique({
        where: { claveIdempotencia: compra.claveIdempotencia },
        include: pedidoCompleto,
    });
    if (previo) {
        return { pedido: previo, duplicado: true };
    }

    const costoEnvioCentavos = obtenerCostoEnvioCentavos();
    const pedido = await prisma.$transaction(async (tx) => {
        const catalogo = await tx.producto.findMany({
            where: {
                id: { in: compra.productos.map((linea) => linea.productoId) },
                tienda: compra.tienda,
                publicado: true,
            },
        });
        const porId = new Map(catalogo.map((producto) => [producto.id, producto]));
        const detalles = compra.productos.map((linea) => {
            const producto = porId.get(linea.productoId);
            if (!producto) {
                throw new ErrorPedido("Uno de los productos no pertenece a esta tienda o ya no está publicado.", 409);
            }
            const precioUnitarioCentavos = obtenerPrecioUnitarioCentavos(producto);
            const subtotalCentavos = precioUnitarioCentavos * linea.cantidad;
            if (!Number.isSafeInteger(subtotalCentavos)) {
                throw new ErrorPedido("El importe del pedido supera el límite permitido.");
            }
            return {
                ...linea,
                nombreProducto: producto.nombre,
                imagenProducto: producto.fotoPrincipal,
                precioUnitarioCentavos,
                subtotalCentavos,
            };
        });
        const subtotalCentavos = detalles.reduce((suma, detalle) => suma + detalle.subtotalCentavos, 0);
        const totalCentavos = subtotalCentavos + costoEnvioCentavos;
        if (!Number.isSafeInteger(totalCentavos)) {
            throw new ErrorPedido("El importe del pedido supera el límite permitido.");
        }
        if (totalCentavos !== compra.totalCotizadoCentavos) {
            throw new ErrorPedido(
                "El total cambió desde que se generó la cotización. Actualiza y revisa el nuevo total antes de registrar.",
                409,
            );
        }

        for (const detalle of detalles) {
            const resultado = await tx.producto.updateMany({
                where: { id: detalle.productoId, stock: { gte: detalle.cantidad } },
                data: { stock: { decrement: detalle.cantidad } },
            });
            if (resultado.count !== 1) {
                throw new ErrorPedido(`No hay existencias suficientes de ${detalle.nombreProducto}.`, 409);
            }
        }

        return tx.pedido.create({
            data: {
                tienda: compra.tienda,
                claveIdempotencia: compra.claveIdempotencia,
                nombreCliente: compra.nombreCliente,
                telefono: compra.telefono,
                direccion: compra.direccion,
                metodoPago: compra.metodoPago,
                clienteDeclaroPago: compra.pagoDeclarado,
                subtotalCentavos,
                costoEnvioCentavos,
                totalCentavos,
                historialEstados: {
                    create: { estado: "EN_REVISION", cambiadoPor: "Cliente" },
                },
                detalles: {
                    create: detalles.map((detalle) => ({
                        productoId: detalle.productoId,
                        nombreProducto: detalle.nombreProducto,
                        imagenProducto: detalle.imagenProducto,
                        cantidad: detalle.cantidad,
                        precioUnitarioCentavos: detalle.precioUnitarioCentavos,
                        subtotalCentavos: detalle.subtotalCentavos,
                    })),
                },
            },
            include: pedidoCompleto,
        });
    });

    return { pedido, duplicado: false };
}

async function actualizarEstadoPedido(id, estado) {
    if (!ESTADOS_OPERATIVOS.has(estado) && estado !== "CANCELADO") {
        throw new ErrorPedido("El estado del pedido no es válido.");
    }
    return prisma.$transaction(async (tx) => {
        const pedido = await tx.pedido.findUnique({
            where: { id },
            include: pedidoCompleto,
        });
        if (!pedido) {
            return null;
        }
        if (pedido.estado === "CANCELADO") {
            if (estado !== "CANCELADO") {
                throw new ErrorPedido("Un pedido cancelado histórico no se puede reabrir.", 409);
            }
            return pedido;
        }
        if (estado === "CANCELADO") {
            throw new ErrorPedido("Los nuevos pedidos usan los cuatro estados operativos y no se pueden cancelar desde este panel.", 409);
        }
        if (pedido.estado === estado) {
            return pedido;
        }
        return tx.pedido.update({
            where: { id },
            data: {
                estado,
                historialEstados: {
                    create: { estado, cambiadoPor: "Administrador" },
                },
            },
            include: pedidoCompleto,
        });
    });
}

module.exports = {
    ErrorPedido,
    METODOS_PAGO,
    actualizarEstadoPedido,
    crearPedido,
    cotizarCompra,
    obtenerCostoEnvioCentavos,
    obtenerPrecioUnitarioCentavos,
    pedidoCompleto,
    validarCompra,
};
