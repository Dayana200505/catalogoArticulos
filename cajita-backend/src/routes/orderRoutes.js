const express = require("express");
const requiereAdmin = require("../middleware/requireAdmin");
const { actualizarEstado, listarPedidos, registrarPedido } = require("../controllers/ordersController");

const router = express.Router();

router.post("/", registrarPedido);
router.get("/", requiereAdmin, listarPedidos);
router.patch("/:id/estado", requiereAdmin, actualizarEstado);

module.exports = router;
