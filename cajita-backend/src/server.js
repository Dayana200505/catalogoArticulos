const express = require("express");
const cors = require("cors");
require("dotenv").config();
const prisma = require("./prisma");
const orderRoutes = require("./routes/orderRoutes");

const app = express();
const origenFrontend = process.env.FRONTEND_URL?.replace(/\/+$/, "");

app.use(cors(origenFrontend ? { origin: origenFrontend } : undefined));
app.use(express.json());
app.use("/api/pedidos", orderRoutes);

app.get("/", (req, res) => {
    res.json({
        mensaje: "Bienvenido a la API de mi tienda"
    });
});

app.get("/api/productos", async (req, res) => {
    try {
        const productos = await prisma.producto.findMany({
            orderBy: { creadoEn: "desc" },
        });
        res.json(productos);
    } catch (error) {
        console.error("Error al obtener productos:", error);
        res.status(500).json({ error: "Error al obtener productos" });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en puerto ${PORT}`);
});