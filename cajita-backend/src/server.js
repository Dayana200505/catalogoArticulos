const express = require("express");
const cors = require("cors");
require("dotenv").config();
const orderRoutes = require("./routes/orderRoutes");
const catalogRoutes = require("./routes/catalogRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { directorioImagenes } = require("./middleware/uploadImages");

const app = express();
const origenFrontend = process.env.FRONTEND_URL?.replace(/\/+$/, "");

app.use(cors(origenFrontend ? { origin: origenFrontend } : undefined));
app.use(express.json({ limit: "2mb" }));
if (!process.env.VERCEL) {
    app.use("/uploads", express.static(directorioImagenes, {
        maxAge: "7d",
        immutable: true,
    }));
}
app.use("/api/pedidos", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", catalogRoutes);

app.get("/", (req, res) => {
    res.json({
        mensaje: "Bienvenido a la API de mi tienda"
    });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }
    if (error.name === "MulterError") {
        const limiteAlcanzado = error.code === "LIMIT_FILE_SIZE" || error.code === "LIMIT_FILE_COUNT";
        res.status(400).json({
            error: limiteAlcanzado
                ? "Las fotos no pueden superar 5 MB cada una ni ser más de 8."
                : "No se pudieron recibir las fotos.",
        });
        return;
    }
    if (error.message === "Solo se permiten imágenes JPG, PNG o WebP.") {
        res.status(400).json({ error: error.message });
        return;
    }
    console.error("Error inesperado en la API:", error);
    res.status(500).json({ error: "Ocurrió un error inesperado en el servidor." });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en puerto ${PORT}`);
});