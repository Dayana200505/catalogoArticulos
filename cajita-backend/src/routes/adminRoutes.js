const express = require("express");
const requiereAdmin = require("../middleware/requireAdmin");
const { iniciarSesion, limitarIntentosLogin } = require("../controllers/adminAuthController");
const {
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
} = require("../controllers/adminController");
const { subirImagenes: procesarSubida } = require("../middleware/uploadImages");

const router = express.Router();

router.post("/login", limitarIntentosLogin, iniciarSesion);
router.use(requiereAdmin);
router.post("/imagenes/blob", subirImagenesBlob);
router.get("/resumen", resumen);
router.get("/pedidos", pedidos);
router.get("/productos", obtenerProductos);
router.post("/productos", guardarProducto);
router.put("/productos/:id", editarProducto);
router.delete("/productos/:id", borrarProducto);
router.get("/categorias", obtenerCategorias);
router.post("/categorias", guardarCategoria);
router.put("/categorias/:id", editarCategoria);
router.delete("/categorias/:id", borrarCategoria);
if (!process.env.VERCEL) {
    router.post("/imagenes", procesarSubida.array("imagenes", 8), subirImagenes);
}

module.exports = router;
