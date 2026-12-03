// Chip RFID del arete.
//
// Un chip de identificación animal (ISO 11784/11785, el que usa la NOM-001-SAG/GAN-2015)
// guarda SOLO el número oficial del animal: unos 15 caracteres, sin peso, fechas ni Apgar.
// Por eso funciona como llave: el lector entrega el número y Ovium busca ese número en la
// base de datos y muestra todos los datos del animal.
//
// Casi todos los lectores portátiles (Bluetooth o USB) "teclean" el número como si fuera un
// teclado y terminan con Enter, así que basta tener el cursor en el campo de lectura.

// Quita espacios, guiones y mayúsculas: "mx-5521 " y "MX5521" son el mismo número.
export function normalizarCodigo(texto) {
  return String(texto ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

// El chip puede traer el país como 484 o MEX y el arete impreso como MX: se ignoran para comparar.
function sinPais(codigo) {
  return codigo.replace(/^(484|MEX|MX)/, '')
}

// Busca el animal cuyo identificador coincide con el número leído del chip.
export function buscarPorChip(animales, lectura) {
  const buscado = normalizarCodigo(lectura)
  if (!buscado) return null
  const sinPaisBuscado = sinPais(buscado)

  return (
    animales.find((animal) =>
      animal.identificadores.some((i) => {
        const valor = normalizarCodigo(i.valor)
        return valor === buscado || (sinPaisBuscado.length >= 4 && sinPais(valor) === sinPaisBuscado)
      }),
    ) ?? null
  )
}

// Número que debería grabar el chip de este animal: su identificador oficial (arete o SINIIGA).
export function numeroDelChip(animal) {
  const oficial = animal.identificadores.find((i) => i.tipo === 'SINIIGA') ??
    animal.identificadores.find((i) => i.tipo === 'arete')
  return oficial ? oficial.valor : null
}
