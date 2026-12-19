const test = require("node:test");
const assert = require("node:assert/strict");
const {
    presentarProducto,
    validarProducto,
} = require("../src/services/catalogService");

const productoValido = {
    tienda: "CAJITA_STORE",
    categoriaId: 3,
    nombre: "Cámara compacta",
    descripcion: "",
    precio: 500,
    stock: 4,
    imagenes: ["/uploads/principal.webp", "/uploads/lateral.webp"],
    fotoPrincipal: "/uploads/principal.webp",
    tieneDescuento: true,
    tipoDescuento: "PORCENTAJE",
    porcentajeDescuento: 20,
    precioDescuento: null,
    publicado: true,
};

test("valida productos de una tienda, fotos principales y descuento porcentual", () => {
    const producto = validarProducto(productoValido);

    assert.equal(producto.tienda, "CAJITA_STORE");
    assert.equal(producto.precio, "500.00");
    assert.equal(producto.porcentajeDescuento, 20);
    assert.equal(producto.imagenes[0], producto.fotoPrincipal);
});

test("rechaza categorías inválidas, fotos sin principal y descuentos fuera de rango", () => {
    assert.throws(() => validarProducto({ ...productoValido, categoriaId: 0 }), /categoría válida/);
    assert.throws(() => validarProducto({ ...productoValido, fotoPrincipal: "/uploads/otra.webp" }), /imagen principal/);
    assert.throws(() => validarProducto({ ...productoValido, porcentajeDescuento: 100 }), /entre 1 y 99/);
    assert.throws(() => validarProducto({
        ...productoValido,
        tipoDescuento: "PRECIO_FINAL",
        porcentajeDescuento: null,
        precioDescuento: 500,
    }), /menor al precio original/);
});

test("presenta precio final y ahorro del producto con descuento", () => {
    const producto = presentarProducto({
        ...productoValido,
        precio: { toString: () => "500.00" },
        precioDescuento: null,
        categoria: { nombre: "Cámaras" },
    });

    assert.equal(producto.precioFinal, 400);
    assert.equal(producto.ahorroPorcentaje, 20);
    assert.equal(producto.categoria, "Cámaras");
});

test("valida descuento como precio final menor que el precio original", () => {
    const producto = validarProducto({
        ...productoValido,
        tipoDescuento: "PRECIO_FINAL",
        porcentajeDescuento: null,
        precioDescuento: 325,
    });

    assert.equal(producto.precioDescuento, "325.00");
    assert.equal(producto.porcentajeDescuento, null);
});
