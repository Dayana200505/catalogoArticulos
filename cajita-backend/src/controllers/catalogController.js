const {
    ErrorCatalogo,
    listarCategorias,
    listarProductosPublicos,
} = require("../services/catalogService");

async function productosPublicos(req, res) {
    try {
        return res.json(await listarProductosPublicos(req.query.tienda));
    } catch (error) {
        if (error instanceof ErrorCatalogo) {
            return res.status(error.status).json({ error: error.message });
        }
        console.error("Error al obtener el catálogo público:", error);
        return res.status(500).json({ error: "No se pudo cargar el catálogo." });
    }
}

async function categoriasPublicas(req, res) {
    try {
        return res.json(await listarCategorias(req.query.tienda));
    } catch (error) {
        if (error instanceof ErrorCatalogo) {
            return res.status(error.status).json({ error: error.message });
        }
        console.error("Error al obtener las categorías públicas:", error);
        return res.status(500).json({ error: "No se pudieron cargar las categorías." });
    }
}

module.exports = {
    categoriasPublicas,
    productosPublicos,
};
