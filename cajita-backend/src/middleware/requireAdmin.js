const { timingSafeEqual } = require("node:crypto");

function requiereAdmin(req, res, next) {
    const tokenConfigurado = process.env.ADMIN_API_TOKEN;
    const tokenRecibido = req.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!tokenConfigurado) {
        return res.status(503).json({ error: "El acceso administrativo no está configurado." });
    }
    if (!tokenRecibido) {
        return res.status(401).json({ error: "Se requiere autenticación administrativa." });
    }

    const esperado = Buffer.from(tokenConfigurado);
    const recibido = Buffer.from(tokenRecibido);
    if (esperado.length !== recibido.length || !timingSafeEqual(esperado, recibido)) {
        return res.status(401).json({ error: "La clave administrativa no es válida." });
    }
    return next();
}

module.exports = requiereAdmin;
