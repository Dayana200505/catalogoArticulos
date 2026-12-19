const prisma = require("../prisma");

const TIENDAS_VALIDAS = new Set(["FASHION_STORE", "CAJITA_STORE"]);
const TIPOS_DESCUENTO_VALIDOS = new Set(["PORCENTAJE", "PRECIO_FINAL"]);
const MAX_PRECIO = 99999999.99;
const MAX_FOTOS = 8;

class ErrorCatalogo extends Error {
    constructor(mensaje, estado = 400) {
        super(mensaje);
        this.status = estado;
    }
}

function normalizarNombre(nombre) {
    return nombre.trim().normalize("NFC").toLocaleLowerCase("es-BO");
}

function validarTienda(tienda) {
    if (!TIENDAS_VALIDAS.has(tienda)) {
        throw new ErrorCatalogo("Selecciona una tienda válida.");
    }
    return tienda;
}

function validarTexto(valor, campo, maximo, { opcional = false } = {}) {
    if (opcional && (valor === undefined || valor === null || valor === "")) {
        return null;
    }
    if (typeof valor !== "string" || !valor.trim() || valor.trim().length > maximo) {
        throw new ErrorCatalogo(`${campo} es obligatorio y no debe superar ${maximo} caracteres.`);
    }
    return valor.trim();
}

function validarPrecio(valor, campo = "El precio") {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0 || numero > MAX_PRECIO) {
        throw new ErrorCatalogo(`${campo} debe ser un importe mayor que cero y menor a Bs ${MAX_PRECIO}.`);
    }
    return numero.toFixed(2);
}

function validarImagenes(imagenes, fotoPrincipal) {
    if (!Array.isArray(imagenes) || imagenes.length > MAX_FOTOS ||
        imagenes.some((url) => typeof url !== "string" || !url.trim() || url.length > 500)) {
        throw new ErrorCatalogo(`Agrega entre 1 y ${MAX_FOTOS} fotos válidas.`);
    }
    if (!fotoPrincipal || !imagenes.includes(fotoPrincipal)) {
        throw new ErrorCatalogo("Selecciona una de las fotos como imagen principal.");
    }
    return imagenes;
}

function validarProducto(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        throw new ErrorCatalogo("Los datos del producto no son válidos.");
    }

    const tienda = validarTienda(datos.tienda);
    const categoriaId = Number(datos.categoriaId);
    const stock = Number(datos.stock);
    if (!Number.isSafeInteger(categoriaId) || categoriaId < 1) {
        throw new ErrorCatalogo("Selecciona una categoría válida.");
    }
    if (!Number.isSafeInteger(stock) || stock < 0 || stock > 999999) {
        throw new ErrorCatalogo("Las unidades disponibles deben ser un número entero entre 0 y 999999.");
    }

    const precio = validarPrecio(datos.precio);
    const tieneDescuento = datos.tieneDescuento === true;
    let porcentajeDescuento = null;
    let precioDescuento = null;

    if (tieneDescuento) {
        if (!TIPOS_DESCUENTO_VALIDOS.has(datos.tipoDescuento)) {
            throw new ErrorCatalogo("Elige si el descuento será por porcentaje o por precio final.");
        }
        if (datos.tipoDescuento === "PORCENTAJE") {
            porcentajeDescuento = Number(datos.porcentajeDescuento);
            if (!Number.isInteger(porcentajeDescuento) ||
                porcentajeDescuento < 1 || porcentajeDescuento > 99) {
                throw new ErrorCatalogo("El descuento debe ser un porcentaje entero entre 1 y 99.");
            }
        } else {
            precioDescuento = validarPrecio(datos.precioDescuento, "El precio con descuento");
            if (Number(precioDescuento) >= Number(precio)) {
                throw new ErrorCatalogo("El precio con descuento debe ser menor al precio original.");
            }
        }
    }

    if (datos.publicado !== undefined && typeof datos.publicado !== "boolean") {
        throw new ErrorCatalogo("El estado de publicación no es válido.");
    }

    return {
        tienda,
        categoriaId,
        nombre: validarTexto(datos.nombre, "El nombre del producto", 120),
        descripcion: validarTexto(datos.descripcion, "La descripción", 2000, { opcional: true }),
        precio,
        stock,
        imagenes: validarImagenes(datos.imagenes, datos.fotoPrincipal),
        fotoPrincipal: datos.fotoPrincipal,
        tieneDescuento,
        porcentajeDescuento,
        precioDescuento,
        publicado: datos.publicado !== false,
    };
}

function obtenerPrecioFinal(producto) {
    const precio = Number(producto.precio);
    if (!producto.tieneDescuento) {
        return precio;
    }
    if (producto.porcentajeDescuento) {
        return Math.round(precio * 100 * (100 - producto.porcentajeDescuento) / 100) / 100;
    }
    return Number(producto.precioDescuento);
}

function presentarProducto(producto) {
    const precio = Number(producto.precio);
    const precioDescuento = producto.precioDescuento === null
        ? null
        : Number(producto.precioDescuento);
    const precioFinal = obtenerPrecioFinal(producto);
    return {
        ...producto,
        categoria: producto.categoria?.nombre || "",
        categoriaTienda: producto.categoria?.tienda || producto.tienda,
        precio,
        precioDescuento,
        precioFinal,
        ahorroPorcentaje: producto.tieneDescuento
            ? Math.round((1 - precioFinal / precio) * 100)
            : 0,
    };
}

async function verificarCategoriaDeTienda(tx, categoriaId, tienda) {
    const categoria = await tx.categoria.findFirst({
        where: { id: categoriaId, tienda },
        select: { id: true },
    });
    if (!categoria) {
        throw new ErrorCatalogo("La categoría no pertenece a la tienda seleccionada.");
    }
}

async function listarProductosPublicos(tienda) {
    validarTienda(tienda);
    const productos = await prisma.producto.findMany({
        where: { tienda, publicado: true },
        include: { categoria: true },
        orderBy: { creadoEn: "desc" },
    });
    return productos.map(presentarProducto);
}

async function listarProductosAdmin({ tienda, categoriaId, busqueda }) {
    const where = {};
    if (tienda) {
        where.tienda = validarTienda(tienda);
    }
    if (categoriaId) {
        const id = Number(categoriaId);
        if (!Number.isSafeInteger(id) || id < 1) {
            throw new ErrorCatalogo("El filtro de categoría no es válido.");
        }
        where.categoriaId = id;
    }
    if (busqueda) {
        where.nombre = { contains: busqueda, mode: "insensitive" };
    }
    const productos = await prisma.producto.findMany({
        where,
        include: { categoria: true },
        orderBy: { creadoEn: "desc" },
    });
    return productos.map(presentarProducto);
}

async function listarCategorias(tienda) {
    validarTienda(tienda);
    return prisma.categoria.findMany({
        where: { tienda },
        include: { _count: { select: { productos: true } } },
        orderBy: { nombre: "asc" },
    });
}

async function crearProducto(datos) {
    const producto = validarProducto(datos);
    await verificarCategoriaDeTienda(prisma, producto.categoriaId, producto.tienda);
    const creado = await prisma.producto.create({
        data: producto,
        include: { categoria: true },
    });
    return presentarProducto(creado);
}

async function actualizarProducto(id, datos) {
    const producto = validarProducto(datos);
    await verificarCategoriaDeTienda(prisma, producto.categoriaId, producto.tienda);
    const existente = await prisma.producto.findUnique({
        where: { id },
        select: {
            tienda: true,
            _count: { select: { detallesPedido: true } },
        },
    });
    if (!existente) {
        throw new ErrorCatalogo("No se encontró el producto.", 404);
    }
    if (existente.tienda !== producto.tienda && existente._count.detallesPedido > 0) {
        throw new ErrorCatalogo(
            "No se puede cambiar de tienda un producto que ya forma parte de pedidos.",
            409,
        );
    }
    const actualizado = await prisma.producto.update({
        where: { id },
        data: producto,
        include: { categoria: true },
    });
    return presentarProducto(actualizado);
}

async function eliminarProducto(id) {
    const [referencias, producto] = await Promise.all([
        prisma.detallePedido.count({ where: { productoId: id } }),
        prisma.producto.findUnique({ where: { id }, select: { id: true } }),
    ]);
    if (!producto) {
        throw new ErrorCatalogo("No se encontró el producto.", 404);
    }
    if (referencias > 0) {
        throw new ErrorCatalogo(
            "Este producto forma parte de pedidos y no se puede eliminar. Puedes ocultarlo para que deje de venderse.",
            409,
        );
    }
    return prisma.producto.delete({ where: { id } });
}

async function crearCategoria(datos) {
    const tienda = validarTienda(datos?.tienda);
    const nombre = validarTexto(datos?.nombre, "El nombre de la categoría", 60);
    const nombreNormalizado = normalizarNombre(nombre);
    try {
        return await prisma.categoria.create({
            data: { tienda, nombre, nombreNormalizado },
            include: { _count: { select: { productos: true } } },
        });
    } catch (error) {
        if (error.code === "P2002") {
            throw new ErrorCatalogo("Ya existe una categoría con ese nombre en esta tienda.", 409);
        }
        throw error;
    }
}

async function actualizarCategoria(id, datos) {
    const nombre = validarTexto(datos?.nombre, "El nombre de la categoría", 60);
    try {
        return await prisma.categoria.update({
            where: { id },
            data: { nombre, nombreNormalizado: normalizarNombre(nombre) },
            include: { _count: { select: { productos: true } } },
        });
    } catch (error) {
        if (error.code === "P2002") {
            throw new ErrorCatalogo("Ya existe una categoría con ese nombre en esta tienda.", 409);
        }
        throw error;
    }
}

async function eliminarCategoria(id) {
    const productos = await prisma.producto.count({ where: { categoriaId: id } });
    if (productos > 0) {
        throw new ErrorCatalogo(
            `No se puede eliminar: ${productos} ${productos === 1 ? "producto usa" : "productos usan"} esta categoría. Mueve los productos a otra categoría primero.`,
            409,
        );
    }
    return prisma.categoria.delete({ where: { id } });
}

async function obtenerResumen() {
    const [conteoPedidos, totalFashion, totalCajita] = await Promise.all([
        prisma.pedido.groupBy({
            by: ["estado"],
            _count: { _all: true },
        }),
        prisma.producto.count({ where: { tienda: "FASHION_STORE" } }),
        prisma.producto.count({ where: { tienda: "CAJITA_STORE" } }),
    ]);
    const pedidosPorEstado = Object.fromEntries(
        ["EN_REVISION", "ACEPTADO", "EMPAQUETADO", "ENTREGADO", "CANCELADO"]
            .map((estado) => [estado, 0]),
    );
    conteoPedidos.forEach(({ estado, _count }) => {
        pedidosPorEstado[estado] = _count._all;
    });
    return {
        pedidosPorEstado,
        productosPorTienda: {
            FASHION_STORE: totalFashion,
            CAJITA_STORE: totalCajita,
        },
        pedidosQueRequierenAccion: pedidosPorEstado.EN_REVISION,
    };
}

module.exports = {
    ErrorCatalogo,
    MAX_FOTOS,
    TIENDAS_VALIDAS,
    actualizarCategoria,
    actualizarProducto,
    crearCategoria,
    crearProducto,
    eliminarCategoria,
    eliminarProducto,
    listarCategorias,
    listarProductosAdmin,
    listarProductosPublicos,
    obtenerPrecioFinal,
    obtenerResumen,
    presentarProducto,
    validarProducto,
};
