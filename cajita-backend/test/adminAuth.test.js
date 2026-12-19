const test = require("node:test");
const assert = require("node:assert/strict");
const {
    crearSesion,
    configuracionDisponible,
    validarCredenciales,
    verificarSesion,
} = require("../src/services/adminAuth");

const configuracionOriginal = {
    usuario: process.env.ADMIN_USERNAME,
    contraseña: process.env.ADMIN_PASSWORD,
    secreto: process.env.ADMIN_SESSION_SECRET,
};

test.before(() => {
    process.env.ADMIN_USERNAME = "admin-test";
    process.env.ADMIN_PASSWORD = "clave-segura-para-pruebas";
    process.env.ADMIN_SESSION_SECRET = "secreto-de-pruebas-de-32-caracteres-minimo";
});

test.after(() => {
    if (configuracionOriginal.usuario === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = configuracionOriginal.usuario;
    if (configuracionOriginal.contraseña === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = configuracionOriginal.contraseña;
    if (configuracionOriginal.secreto === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = configuracionOriginal.secreto;
});

test("valida credenciales y firma sesiones administrativas temporales", () => {
    assert.equal(configuracionDisponible(), true);
    assert.equal(validarCredenciales("admin-test", "clave-segura-para-pruebas"), true);
    assert.equal(validarCredenciales("admin-test", "incorrecta"), false);

    const token = crearSesion("admin-test");
    assert.equal(verificarSesion(token), true);
    assert.equal(verificarSesion(`${token}x`), false);
    assert.equal(verificarSesion("token-invalido"), false);
});
