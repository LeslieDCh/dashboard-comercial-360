import { dec, entero, pct, reales, realesExacto, variacion } from './formato.js'

/**
 * Indicadores: cómo se muestran y cómo se calculan en el modelo de Power BI.
 * `region` es el campo equivalente en el desglose por región (si existe).
 */
export const METRICAS = {
  ventas: {
    nombre: 'Ventas', fmt: (x) => reales(x), exacto: realesExacto, region: 'ventas',
    def: 'Precio de los productos en pedidos válidos. No incluye flete.',
    dax: 'Ventas = SUM ( Ventas[precio_item] )',
  },
  pedidos: {
    nombre: 'Pedidos', fmt: entero, region: 'pedidos',
    def: 'Pedidos no cancelados ni marcados como no disponibles.',
    dax: 'Pedidos = CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[valido] = TRUE () )',
  },
  ticket: {
    nombre: 'Ticket promedio', fmt: (x) => `R$ ${dec(x, 2)}`, region: 'ticket',
    def: 'Venta promedio por pedido.',
    dax: 'Ticket promedio = DIVIDE ( [Ventas], [Pedidos] )',
  },
  clientes: {
    nombre: 'Clientes', fmt: entero, region: 'clientes',
    def: 'Clientes únicos con al menos un pedido válido.',
    dax: 'Clientes = CALCULATE ( DISTINCTCOUNT ( Pedidos[cliente_id] ), Pedidos[valido] = TRUE () )',
  },
  crecimiento: {
    nombre: 'Crecimiento 2018', fmt: variacion,
    def: 'Ventas de ene–ago 2018 contra ene–ago 2017 (mismos meses).',
    dax: 'Crecimiento 2018 (ene-ago) =\nDIVIDE (\n    CALCULATE ( [Ventas], Calendario[Año] = 2018 ),\n    CALCULATE ( [Ventas], Calendario[Año] = 2017, Calendario[MesNum] <= 8 )\n) - 1',
  },
  recompra: {
    nombre: 'Clientes con recompra', fmt: (x) => pct(x),
    def: 'Clientes con más de un pedido válido en el periodo.',
    dax: 'Clientes con recompra % =\nDIVIDE ( COUNTROWS ( FILTER ( Clientes, [Pedidos] > 1 ) ), [Clientes] )',
  },
  pedidos_recompra: {
    nombre: 'Pedidos de recompra', fmt: entero,
    def: 'Pedidos desde la segunda compra de cada cliente.',
    dax: 'Pedidos de recompra = CALCULATE ( [Pedidos], Pedidos[compra_n] > 1 )',
  },
  flete_pct: {
    nombre: 'Flete sobre ventas', fmt: (x) => pct(x), region: 'flete_pct',
    def: 'Cuánto pesa el flete frente al valor de los productos.',
    dax: 'Flete sobre ventas % = DIVIDE ( [Flete], [Ventas] )',
  },
  dias: {
    nombre: 'Días de entrega', fmt: (x) => dec(x, 1), region: 'dias', menorMejor: true,
    def: 'Días promedio entre la compra y la entrega al cliente.',
    dax: 'Días de entrega =\nCALCULATE ( AVERAGE ( Pedidos[dias_entrega] ), Pedidos[entregado] = TRUE () )',
  },
  a_tiempo: {
    nombre: 'Entregas a tiempo', fmt: (x) => pct(x), region: 'a_tiempo',
    def: 'Pedidos entregados antes de la fecha prometida.',
    dax: 'Entregas a tiempo % =\nDIVIDE (\n    CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[a_tiempo] = TRUE () ),\n    CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[entregado] = TRUE () )\n)',
  },
  nota: {
    nombre: 'Nota promedio', fmt: (x) => dec(x, 2),
    def: 'Promedio de la reseña del cliente, de 1 a 5.',
    dax: 'Nota promedio = AVERAGE ( Pedidos[Nota] )',
  },
  notas_bajas: {
    nombre: 'Notas 1 y 2', fmt: (x) => pct(x), menorMejor: true,
    def: 'Reseñas con 1 o 2 estrellas sobre el total de reseñas.',
    dax: 'Notas 1 y 2 % =\nDIVIDE (\n    CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[Nota] IN { 1, 2 } ),\n    CALCULATE ( COUNTROWS ( Pedidos ), NOT ISBLANK ( Pedidos[Nota] ) )\n)',
  },
  cancelados: {
    nombre: 'Cancelados', fmt: (x) => pct(x), menorMejor: true,
    def: 'Pedidos cancelados o no disponibles sobre el total.',
    dax: 'Pedidos cancelados % =\nDIVIDE (\n    CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[valido] = FALSE () ),\n    COUNTROWS ( Pedidos )\n)',
  },
}
