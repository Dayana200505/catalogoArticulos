const {
    createHmac,
    randomUUID,
    timingSafeEqual,
} = require("node:crypto");

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

function compararSecretos(esperado, recibido) {
    const esperadoBuffer = Buffer.from(esperado || "");
    const recibidoBuffer = Buffer.from(recibido || "");
    return esperadoBuffer.length === recibidoBuffer.length &&
        timingSafeEqual(esperadoBuffer, recibidoBuffer);
}

function configuracionDisponible() {
    return Boolean(
        process.env.ADMIN_USERNAME &&
        process.env.ADMIN_PASSWORD?.length >= 12 &&
        process.env.ADMIN_SESSION_SECRET?.length >= 32,
    );
}

function validarCredenciales(usuario, contraseña) {
    return configuracionDisponible() &&
        compararSecretos(process.env.ADMIN_USERNAME, usuario) &&
        compararSecretos(process.env.ADMIN_PASSWORD, contraseña);
}

function firmar(payload) {
    return createHmac("sha256", process.env.ADMIN_SESSION_SECRET)
        .update(payload)
        .digest("base64url");
}

function crearSesion(usuario = process.env.ADMIN_USERNAME) {
    const payload = Buffer.from(JSON.stringify({
        sub: usuario,
        exp: Date.now() + SESSION_DURATION_MS,
        nonce: randomUUID(),
    })).toString("base64url");

    return `${payload}.${firmar(payload)}`;
}

function verificarSesion(token) {
    if (!configuracionDisponible() || typeof token !== "string") {
        return false;
    }

    const [payload, firma, extra] = token.split(".");
    if (!payload || !firma || extra) {
        return false;
    }

    const firmaEsperada = Buffer.from(firmar(payload));
    const firmaRecibida = Buffer.from(firma);
    if (firmaEsperada.length !== firmaRecibida.length ||
        !timingSafeEqual(firmaEsperada, firmaRecibida)) {
        return false;
    }

    try {
        const sesion = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        return sesion.sub === process.env.ADMIN_USERNAME &&
            Number.isSafeInteger(sesion.exp) &&
            sesion.exp > Date.now() &&
            typeof sesion.nonce === "string";
    } catch (error) {
        if (error instanceof SyntaxError) {
            return false;
        }
        throw error;
    }
}

module.exports = {
    crearSesion,
    configuracionDisponible,
    validarCredenciales,
    verificarSesion,
};
