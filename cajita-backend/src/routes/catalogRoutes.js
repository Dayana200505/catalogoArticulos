const express = require("express");
const {
    categoriasPublicas,
    productosPublicos,
} = require("../controllers/catalogController");

const router = express.Router();

router.get("/productos", productosPublicos);
router.get("/categorias", categoriasPublicas);

module.exports = router;
