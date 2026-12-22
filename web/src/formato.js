const nf = (d) => new Intl.NumberFormat('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d })

export const entero = (x) => nf(0).format(x)
export const dec = (x, d = 1) => nf(d).format(x)
export const pct = (x, d = 1) => `${nf(d).format(x * 100)}%`
export const variacion = (x) => `${x >= 0 ? '+' : '−'}${nf(1).format(Math.abs(x) * 100)}%`

/** R$ compacto: 13.4 M, 820 mil, 137 */
export function reales(x, d = 1) {
  const a = Math.abs(x)
  if (a === 0) return 'R$ 0'
  if (a >= 1e6) return `R$ ${nf(d).format(x / 1e6)} M`
  if (a >= 1e4) return `R$ ${nf(0).format(x / 1e3)} mil`
  return `R$ ${nf(a < 1000 ? 2 : 0).format(x)}`
}
export const realesExacto = (x) => `R$ ${nf(0).format(x)}`

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export const MES_CORTO = MESES
/** '2017-03' -> 'Mar 17' */
export const mesCorto = (am) => `${MESES[+am.slice(5) - 1]} ${am.slice(2, 4)}`

/** Escala "redonda" para un eje: paso 1, 2, 2.5 o 5 × 10^k y entre 3 y 5 marcas. */
export function escala(min, max, marcas = 4) {
  const bruto = (max - min) / marcas || 1
  const p = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= bruto)
  const base = Math.floor(min / paso) * paso
  const tope = Math.ceil(max / paso) * paso
  const ticks = []
  for (let t = base; t <= tope + paso / 2; t += paso) ticks.push(+t.toFixed(10))
  return { base, tope, ticks }
}
