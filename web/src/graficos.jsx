import { useId, useLayoutEffect, useRef, useState } from 'react'
import { escala } from './formato.js'

function useAncho() {
  const ref = useRef(null)
  const [ancho, setAncho] = useState(0)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho]
}

function Tooltip({ x, y, ancho, children }) {
  const izquierda = x > ancho - 170
  return (
    <div className="tip" style={{ left: izquierda ? undefined : x + 14, right: izquierda ? ancho - x + 14 : undefined, top: y }}>
      {children}
    </div>
  )
}

/** Curva suave sin rebasar los puntos (puntos de control horizontales). */
function curva(pts) {
  let d = ''
  pts.forEach(([x, y], i) => {
    if (i === 0) return (d = `M${x},${y}`)
    const [x0, y0] = pts[i - 1]
    const dx = (x - x0) / 2.4
    d += ` C${x0 + dx},${y0} ${x - dx},${y} ${x},${y}`
  })
  return d
}

function Rejilla({ ticks, y, x0, x1, formato }) {
  return ticks.map((t) => (
    <g key={t}>
      <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} className="rejilla" />
      <text x={x0 - 8} y={y(t)} dy="0.32em" textAnchor="end" className="eje">{formato(t)}</text>
    </g>
  ))
}

/**
 * Líneas sobre un eje X de etiquetas. series: [{nombre, color, valores: (number|null)[]}]
 * Pasar el cursor muestra una guía vertical y los valores del punto.
 */
export function Lineas({ series, etiquetas, formato, formatoEje = formato, alto = 230, min = 0, cadaEtiqueta = 1, area = false }) {
  const [ref, ancho] = useAncho()
  const [i, setI] = useState(null)
  const m = { iz: 58, de: 14, ar: 14, ab: 30 }
  const n = etiquetas.length
  const todos = series.flatMap((s) => s.valores).filter((v) => v != null)
  const { base, tope, ticks } = escala(min === 'auto' ? Math.min(...todos) * 0.97 : min, Math.max(...todos), min === 'auto' ? 3 : 4)
  const uid = useId().replace(/:/g, '')
  const w = Math.max(ancho, 200)
  const paso = Math.max(cadaEtiqueta, Math.ceil((52 * n) / (w - m.iz - m.de)))
  const x = (k) => m.iz + (n === 1 ? 0 : (k * (w - m.iz - m.de)) / (n - 1))
  const y = (v) => m.ar + (1 - (v - base) / (tope - base)) * (alto - m.ar - m.ab)
  const mover = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * w
    setI(Math.max(0, Math.min(n - 1, Math.round(((px - m.iz) / (w - m.iz - m.de)) * (n - 1)))))
  }

  return (
    <div className="grafico" ref={ref}>
      {ancho > 0 && (
        <svg width={w} height={alto} onMouseMove={mover} onMouseLeave={() => setI(null)} role="img">
          <Rejilla ticks={ticks} y={y} x0={m.iz} x1={w - m.de} formato={formatoEje} />
          {etiquetas.map((e, k) => (k % paso === 0 || (k === n - 1 && (n - 1) % paso > paso / 2)) && (
            <text key={k} x={x(k)} y={alto - 8} textAnchor="middle" className="eje">{e}</text>
          ))}
          {series.map((s, si) => {
            const pts = s.valores.map((v, k) => (v == null ? null : [x(k), y(v)])).filter(Boolean)
            return (
              <g key={s.nombre}>
                {area && pts.length > 1 && (
                  <path d={`${curva(pts)} L${pts.at(-1)[0]},${y(base)} L${pts[0][0]},${y(base)} Z`} fill={`url(#${uid}-${si})`} />
                )}
                <defs>
                  <linearGradient id={`${uid}-${si}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.18" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={curva(pts)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )
          })}
          {i != null && (
            <g>
              <line x1={x(i)} x2={x(i)} y1={m.ar} y2={alto - m.ab} className="guia" />
              {series.map((s) => s.valores[i] != null && (
                <circle key={s.nombre} cx={x(i)} cy={y(s.valores[i])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
      )}
      {i != null && (
        <Tooltip x={x(i)} y={8} ancho={w}>
          <b>{etiquetas[i]}</b>
          {series.map((s) => s.valores[i] != null && (
            <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}<em>{formato(s.valores[i])}</em></span>
          ))}
        </Tooltip>
      )}
    </div>
  )
}

/** Columnas apiladas. datos: [{etiqueta, valores: number[]}], series: [{nombre, color}] */
export function Columnas({ datos, series, formato, formatoEje = formato, alto = 230, cadaEtiqueta = 1, etiquetaTip = (d) => d.etiqueta }) {
  const [ref, ancho] = useAncho()
  const [i, setI] = useState(null)
  const m = { iz: 52, de: 8, ar: 14, ab: 30 }
  const w = Math.max(ancho, 200)
  const { tope, ticks } = escala(0, Math.max(...datos.map((d) => d.valores.reduce((a, b) => a + b, 0))))
  const banda = (w - m.iz - m.de) / datos.length
  const bw = Math.min(28, banda * 0.62)
  const paso = Math.max(cadaEtiqueta, Math.ceil(52 / banda))
  const y = (v) => m.ar + (1 - v / tope) * (alto - m.ar - m.ab)

  return (
    <div className="grafico" ref={ref}>
      {ancho > 0 && (
        <svg width={w} height={alto} onMouseLeave={() => setI(null)} role="img">
          <Rejilla ticks={ticks} y={y} x0={m.iz} x1={w - m.de} formato={formatoEje} />
          {datos.map((d, k) => {
            const cx = m.iz + banda * k + banda / 2
            let acum = 0
            const partes = d.valores.map((v, s) => {
              const y0 = y(acum), y1 = y(acum + v)
              acum += v
              const h = Math.max(0, y0 - y1 - (s > 0 ? 2 : 0))
              const ultimo = d.valores.slice(s + 1).every((z) => z === 0)
              const r = ultimo ? Math.min(4, h) : 0
              const top = y1, x0 = cx - bw / 2
              return h > 0 && (
                <path key={s} fill={series[s].color} opacity={i == null || i === k ? 1 : 0.45}
                  d={`M${x0},${top + h} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${top + h} Z`} />
              )
            })
            return (
              <g key={k}>
                {partes}
                <rect x={m.iz + banda * k} y={m.ar} width={banda} height={alto - m.ar - m.ab} fill="transparent" onMouseEnter={() => setI(k)} />
                {(k % paso === 0) && <text x={cx} y={alto - 8} textAnchor="middle" className="eje">{d.etiqueta}</text>}
              </g>
            )
          })}
        </svg>
      )}
      {i != null && (
        <Tooltip x={m.iz + banda * i + banda / 2} y={8} ancho={w}>
          <b>{etiquetaTip(datos[i])}</b>
          {series.map((s, k) => (
            <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}<em>{formato(datos[i].valores[k])}</em></span>
          ))}
        </Tooltip>
      )}
    </div>
  )
}

/** Dona con valor central. Pasar el cursor cambia el centro; clic selecciona. */
export function Dona({ items, total, etiquetaTotal, formato, seleccion, onSeleccion, tam = 200 }) {
  const [sobre, setSobre] = useState(null)
  const suma = items.reduce((a, b) => a + b.valor, 0)
  const R = tam / 2, grosor = 22, r = R - grosor / 2 - 4
  let ang = -Math.PI / 2
  const activo = sobre ?? seleccion
  const it = items.find((x) => x.nombre === activo)
  return (
    <div className="dona" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img">
        <circle cx={R} cy={R} r={r} fill="none" stroke="#EEF0F8" strokeWidth={grosor} />
        {items.map((x) => {
          const a = (x.valor / suma) * Math.PI * 2
          const hueco = items.length > 1 ? Math.min(0.035, a / 3) : 0
          const a0 = ang + hueco / 2, a1 = ang + a - hueco / 2
          ang += a
          const p = (t) => [R + r * Math.cos(t), R + r * Math.sin(t)]
          const [x0, y0] = p(a0), [x1, y1] = p(a1)
          const on = activo === x.nombre
          return (
            <path key={x.nombre} d={`M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`}
              fill="none" stroke={x.color} strokeWidth={on ? grosor + 8 : grosor} strokeLinecap="butt"
              opacity={activo && !on ? 0.35 : 1} style={{ cursor: onSeleccion ? 'pointer' : 'default', transition: 'opacity .2s, stroke-width .2s' }}
              onMouseEnter={() => setSobre(x.nombre)} onMouseLeave={() => setSobre(null)}
              onClick={() => onSeleccion?.(seleccion === x.nombre ? null : x.nombre)} />
          )
        })}
      </svg>
      <div className="dona-centro">
        <strong>{it ? formato(it.valor) : total}</strong>
        <span>{it ? `${it.nombre} · ${Math.round((it.valor / suma) * 100)}%` : etiquetaTotal}</span>
      </div>
    </div>
  )
}

/** Barras horizontales en HTML: nombre, barra y valor visibles. */
export function Barras({ items, formato, color = 'var(--indigo)', max, onClic, activo }) {
  const tope = max ?? Math.max(...items.map((x) => x.valor))
  return (
    <ul className="barras">
      {items.map((x) => (
        <li key={x.nombre} className={onClic ? 'clic' + (activo === x.nombre ? ' on' : '') : ''} onClick={() => onClic?.(x.nombre)}>
          <span className="b-nombre">{x.nombre}</span>
          <span className="b-pista"><span style={{ width: `${(x.valor / tope) * 100}%`, background: x.color ?? color }} /></span>
          <span className="b-valor">{formato(x.valor)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Mini línea para las tarjetas de color. */
export function Chispa({ valores, alto = 46, color = '#fff' }) {
  const [ref, ancho] = useAncho()
  const w = Math.max(ancho, 60)
  const mx = Math.max(...valores), mn = Math.min(...valores)
  const pts = valores.map((v, k) => [(k * (w - 4)) / (valores.length - 1) + 2, 4 + (1 - (v - mn) / (mx - mn || 1)) * (alto - 8)])
  return (
    <div ref={ref} className="chispa">
      {ancho > 0 && valores.length > 1 && (
        <svg width={w} height={alto}>
          <path d={curva(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" opacity="0.9" />
          <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="3.5" fill={color} />
        </svg>
      )}
    </div>
  )
}
