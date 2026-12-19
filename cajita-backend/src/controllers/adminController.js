const fs = require("node:fs/promises");
const path = require("node:path");
const prisma = require("../prisma");
const { handleUpload } = require("@vercel/blob/client");
const { crearEnlaceWhatsAppCliente } = require("../services/orderFormatting");
const { directorioImagenes } = require("../middleware/uploadImages");
const {
    ErrorCatalogo,
    actualizarCategoria,
    actualizarProducto,
    crearCategoria,
    crearProducto,
    eliminarCategoria,
    eliminarProducto,
    listarCategorias,
    listarProductosAdmin,
    obtenerResumen,
} = require("../services/catalogService");

function responderError(res, error, accion) {
    if (error instanceof ErrorCatalogo) {
        return res.status(error.status).json({ error: error.message });
    }
    if (error.code === "P2025") {
        return res.status(404).json({ error: "No se encontró el registro solicitado." });
    }
    if (error.code === "P2003") {
        return res.status(409).json({
            error: "El registro está siendo utilizado por otra operación y no se puede eliminar.",
        });
    }
    console.error(`Error al ${accion}:`, error);
    return res.status(500).json({ error: `No se pudo ${accion}.` });
}

function validarId(valor) {
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function obtenerProductos(req, res) {
    try {
        return res.json(await listarProductosAdmin({
            tienda: req.query.tienda,
            categoriaId: req.query.categoriaId,
            busqueda: typeof req.query.q === "string" ? req.query.q.trim().slice(0, 120) : "",
        }));
    } catch (error) {
        return responderError(res, error, "cargar los productos");
    }
}

async function guardarProducto(req, res) {
    try {
        const producto = await crearProducto(req.body);
        return res.status(201).json(producto);
    } catch (error) {
        return responderError(res, error, "crear el producto");
    }
}

async function editarProducto(req, res) {
    const id = validarId(req.params.id);
    if (!id) {
        return res.status(400).json({ error: "El identificador del producto no es válido." });
    }
    try {
        const producto = await actualizarProducto(id, req.body);
        return res.json(producto);
    } catch (error) {
        return responderError(res, error, "actualizar el producto");
    }
}

async function borrarProducto(req, res) {
    const id = validarId(req.params.id);
    if (!id) {
        return res.status(400).json({ error: "El identificador del producto no es válido." });
    }
    try {
        await eliminarProducto(id);
        return res.status(204).end();
    } catch (error) {
        return responderError(res, error, "eliminar el producto");
    }
}

async function obtenerCategorias(req, res) {
    try {
        return res.json(await listarCategorias(req.query.tienda));
    } catch (error) {
        return responderError(res, error, "cargar las categorías");
    }
}

async function guardarCategoria(req, res) {
    try {
        return res.status(201).json(await crearCategoria(req.body));
    } catch (error) {
        return responderError(res, error, "crear la categoría");
    }
}

async function editarCategoria(req, res) {
    const id = validarId(req.params.id);
    if (!id) {
        return res.status(400).json({ error: "El identificador de la categoría no es válido." });
    }
    try {
        return res.json(await actualizarCategoria(id, req.body));
    } catch (error) {
        return responderError(res, error, "actualizar la categoría");
    }
}

async function borrarCategoria(req, res) {
    const id = validarId(req.params.id);
    if (!id) {
        return res.status(400).json({ error: "El identificador de la categoría no es válido." });
    }
    try {
        await eliminarCategoria(id);
        return res.status(204).end();
    } catch (error) {
        return responderError(res, error, "eliminar la categoría");
    }
}

function imagenValida(bytes, mime) {
    if (mime === "image/jpeg") {
        return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mime === "image/png") {
        return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    return mime === "image/webp" &&
        bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP";
}

async function subirImagenes(req, res) {
    const archivos = req.files || [];
    if (!archivos.length) {
        return res.status(400).json({ error: "Selecciona al menos una imagen." });
    }

    try {
        for (const archivo of archivos) {
            const bytes = await fs.readFile(archivo.path);
            if (!imagenValida(bytes, archivo.mimetype)) {
                await Promise.all(archivos.map((item) => fs.unlink(item.path).catch((error) => {
                    if (error.code !== "ENOENT") {
                        throw error;
                    }
                })));
                return res.status(400).json({ error: "El contenido de una imagen no coincide con su formato." });
            }
        }
        return res.status(201).json({
            imagenes: archivos.map((archivo) => `/uploads/${path.basename(archivo.filename)}`),
        });
    } catch (error) {
        console.error("Error al procesar las imágenes:", error);
        return res.status(500).json({ error: "No se pudieron procesar las imágenes." });
    }
}

async function subirImagenesBlob(req, res) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
        return res.status(503).json({ error: "El almacenamiento de imágenes no está configurado." });
    }

    try {
        const resultado = await handleUpload({
            body: req.body,
            request: req,
            onBeforeGenerateToken: async () => {
                return {
                    allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
                    maximumSizeInBytes: 5 * 1024 * 1024,
                    addRandomSuffix: true,
                };
            },
        });
        return res.json(resultado);
    } catch (error) {
        console.error("Error al autorizar la subida de imágenes:", error);
        const status = Number.isInteger(error.statusCode) &&
            error.statusCode >= 400 && error.statusCode < 500
            ? error.statusCode
            : 400;
        return res.status(status).json({
            error: error.message || "No se pudo autorizar la subida de imágenes.",
        });
    }
}

async function resumen(req, res) {
    try {
        return res.json(await obtenerResumen());
    } catch (error) {
        console.error("Error al cargar el resumen administrativo:", error);
        return res.status(500).json({ error: "No se pudo cargar el resumen." });
    }
}

async function pedidos(req, res) {
    const where = {};
    if (req.query.tienda) {
        if (!["FASHION_STORE", "CAJITA_STORE"].includes(req.query.tienda)) {
            return res.status(400).json({ error: "Selecciona una tienda válida." });
        }
        where.tienda = req.query.tienda;
    }
    if (req.query.estado) {
        const estados = ["EN_REVISION", "ACEPTADO", "EMPAQUETADO", "ENTREGADO", "CANCELADO"];
        if (!estados.includes(req.query.estado)) {
            return res.status(400).json({ error: "Selecciona un estado válido." });
        }
        where.estado = req.query.estado;
    }
    const busqueda = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    if (busqueda) {
        const id = Number(busqueda);
        where.OR = [
            { nombreCliente: { contains: busqueda, mode: "insensitive" } },
            { telefono: { contains: busqueda } },
            ...(Number.isSafeInteger(id) && id > 0 ? [{ id }] : []),
        ];
    }

    try {
        const resultado = await prisma.pedido.findMany({
            where,
            orderBy: [
                { estado: "asc" },
                { creadoEn: "asc" },
            ],
            include: {
                detalles: { orderBy: { id: "asc" } },
                historialEstados: { orderBy: { creadoEn: "asc" } },
            },
        });
        return res.json(resultado.map((pedido) => ({
            ...pedido,
            enlaceWhatsAppCliente: crearEnlaceWhatsAppCliente(pedido),
        })));
    } catch (error) {
        console.error("Error al obtener pedidos administrativos:", error);
        return res.status(500).json({ error: "No se pudieron cargar los pedidos." });
    }
}

module.exports = {
    borrarCategoria,
    borrarProducto,
    editarCategoria,
    editarProducto,
    guardarCategoria,
    guardarProducto,
    obtenerCategorias,
    obtenerProductos,
    pedidos,
    resumen,
    subirImagenes,
    subirImagenesBlob,
};
