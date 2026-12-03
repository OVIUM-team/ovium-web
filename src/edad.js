// Edad de un animal en palabras de rancho, a partir de su fecha de nacimiento ("AAAA-MM-DD").
// 3 años 8 meses · 5 meses 12 días · 20 días. Sin fecha: "no registrada".
export function edadTexto(nacimiento, hoy) {
  if (!nacimiento) return 'no registrada'
  const [a, m, d] = nacimiento.split('-').map(Number)
  const [ah, mh, dh] = hoy.split('-').map(Number)
  let meses = (ah - a) * 12 + (mh - m)
  if (dh < d) meses -= 1
  if (meses < 0) return 'no registrada'

  if (meses === 0) {
    const dias = Math.round((Date.UTC(ah, mh - 1, dh) - Date.UTC(a, m - 1, d)) / 86_400_000)
    return `${dias} ${dias === 1 ? 'día' : 'días'}`
  }
  const años = Math.floor(meses / 12)
  const resto = meses % 12
  const partes = []
  if (años) partes.push(`${años} ${años === 1 ? 'año' : 'años'}`)
  if (resto) partes.push(`${resto} ${resto === 1 ? 'mes' : 'meses'}`)
  return partes.join(' ')
}
