const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");

const directorioImagenes = path.resolve(__dirname, "../../uploads");
const extensionesPorMime = new Map([
    ["image/jpeg", ".jpg"],
    ["image/png", ".png"],
    ["image/webp", ".webp"],
]);

if (!process.env.VERCEL) {
    fs.mkdirSync(directorioImagenes, { recursive: true });
}

const almacenamiento = process.env.VERCEL
    ? multer.memoryStorage()
    : multer.diskStorage({
        destination: directorioImagenes,
        filename(req, archivo, callback) {
            callback(null, `${randomUUID()}${extensionesPorMime.get(archivo.mimetype)}`);
        },
    });

const subirImagenes = multer({
    storage: almacenamiento,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 8,
    },
    fileFilter(req, archivo, callback) {
        if (!extensionesPorMime.has(archivo.mimetype)) {
            callback(new Error("Solo se permiten imágenes JPG, PNG o WebP."));
            return;
        }
        callback(null, true);
    },
});

module.exports = {
    directorioImagenes,
    subirImagenes,
};
