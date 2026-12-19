const {
    crearSesion,
    configuracionDisponible,
    validarCredenciales,
} = require("../services/adminAuth");

const intentosPorIp = new Map();
const VENTANA_LOGIN_MS = 15 * 60 * 1000;
const MAX_INTENTOS_LOGIN = 10;

function limitarIntentosLogin(req, res, next) {
    const ahora = Date.now();
    const ip = req.ip;
    const registro = intentosPorIp.get(ip);

    if (registro && registro.venceEn > ahora && registro.intentos >= MAX_INTENTOS_LOGIN) {
        return res.status(429).json({
            error: "Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.",
        });
    }

    if (intentosPorIp.size > 5000) {
        for (const [clave, valor] of intentosPorIp) {
            if (valor.venceEn <= ahora) {
                intentosPorIp.delete(clave);
            }
        }
    }
    return next();
}

function iniciarSesion(req, res) {
    if (!configuracionDisponible()) {
        return res.status(503).json({
            error: "Configura ADMIN_USERNAME, ADMIN_PASSWORD (mínimo 12 caracteres) y ADMIN_SESSION_SECRET (mínimo 32 caracteres).",
        });
    }

    const { usuario, contraseña } = req.body || {};
    if (!validarCredenciales(usuario, contraseña)) {
        const ahora = Date.now();
        const registro = intentosPorIp.get(req.ip);
        const intentos = registro && registro.venceEn > ahora ? registro.intentos + 1 : 1;
        intentosPorIp.set(req.ip, {
            intentos,
            venceEn: ahora + VENTANA_LOGIN_MS,
        });
        return res.status(401).json({ error: "El usuario o la contraseña no son válidos." });
    }

    intentosPorIp.delete(req.ip);
    return res.json({
        token: crearSesion(usuario),
        usuario,
        expiraEnMs: Date.now() + 8 * 60 * 60 * 1000,
    });
}

module.exports = {
    iniciarSesion,
    limitarIntentosLogin,
};
