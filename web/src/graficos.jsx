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

function useUid() {
  return useId().replace(/[^a-zA-Z0-9]/g, '')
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
      <text x={x0 - 10} y={y(t)} dy="0.32em" textAnchor="end" className="eje">{formato(t)}</text>
    </g>
  ))
}

/** Rayas diagonales sobre un color, como las barras de la referencia. */
function Rayas({ id, color }) {
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill={color} />
      <rect width="3" height="8" fill="#fff" opacity="0.28" />
    </pattern>
  )
}

/**
 * Líneas con área suave. series: [{nombre, color, valores: (number|null)[]}]
 * Pasar el cursor muestra una guía, el punto y su valor.
 */
export function Lineas({ series, etiquetas, formato, formatoEje = formato, alto = 230, min = 0, cadaEtiqueta = 1 }) {
  const [ref, ancho] = useAncho()
  const [i, setI] = useState(null)
  const uid = useUid()
  const m = { iz: 62, de: 16, ar: 16, ab: 30 }
  const n = etiquetas.length
  const todos = series.flatMap((s) => s.valores).filter((v) => v != null)
  const { base, tope, ticks } = escala(min === 'auto' ? Math.min(...todos) * 0.97 : min, Math.max(...todos), min === 'auto' ? 3 : 4)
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
          <defs>
            {series.map((s, si) => (
              <g key={si}>
                <linearGradient id={`${uid}a${si}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={series.length > 1 ? 0.16 : 0.32} />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
                <filter id={`${uid}s${si}`} x="-5%" y="-20%" width="110%" height="160%">
                  <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor={s.color} floodOpacity="0.35" />
                </filter>
              </g>
            ))}
          </defs>
          <Rejilla ticks={ticks} y={y} x0={m.iz} x1={w - m.de} formato={formatoEje} />
          {etiquetas.map((e, k) => (k % paso === 0 || (k === n - 1 && (n - 1) % paso > paso / 2)) && (
            <text key={k} x={x(k)} y={alto - 8} textAnchor="middle" className="eje">{e}</text>
          ))}
          {series.map((s, si) => {
            const pts = s.valores.map((v, k) => (v == null ? null : [x(k), y(v)])).filter(Boolean)
            return pts.length > 1 && (
              <g key={s.nombre}>
                <path d={`${curva(pts)} L${pts.at(-1)[0]},${y(base)} L${pts[0][0]},${y(base)} Z`} fill={`url(#${uid}a${si})`} />
                <path d={curva(pts)} fill="none" stroke={s.color} strokeWidth="3" strokeLinecap="round" filter={`url(#${uid}s${si})`} />
              </g>
            )
          })}
          {i != null && (
            <g>
              <line x1={x(i)} x2={x(i)} y1={m.ar} y2={alto - m.ab} className="guia" />
              {series.map((s) => s.valores[i] != null && (
                <circle key={s.nombre} cx={x(i)} cy={y(s.valores[i])} r="6" fill="#fff" stroke={s.color} strokeWidth="3.5" />
              ))}
            </g>
          )}
        </svg>
      )}
      {i != null && (
        <Tooltip x={x(i)} y={4} ancho={w}>
          <b>{etiquetas[i]}</b>
          {series.map((s) => s.valores[i] != null && (
            <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}<em>{formato(s.valores[i])}</em></span>
          ))}
        </Tooltip>
      )}
    </div>
  )
}

/**
 * Columnas en forma de cápsula sobre una pista gris; la primera serie va con rayas.
 * datos: [{etiqueta, valores: number[]}], series: [{nombre, color}]
 */
export function Columnas({ datos, series, formato, formatoEje = formato, alto = 230, cadaEtiqueta = 1, etiquetaTip = (d) => d.etiqueta }) {
  const [ref, ancho] = useAncho()
  const [i, setI] = useState(null)
  const uid = useUid()
  const m = { iz: 52, de: 8, ar: 14, ab: 30 }
  const w = Math.max(ancho, 200)
  const { tope, ticks } = escala(0, Math.max(...datos.map((d) => d.valores.reduce((a, b) => a + b, 0))))
  const banda = (w - m.iz - m.de) / datos.length
  const bw = Math.max(8, Math.min(30, banda * 0.66))
  const paso = Math.max(cadaEtiqueta, Math.ceil(52 / banda))
  const y = (v) => m.ar + (1 - v / tope) * (alto - m.ar - m.ab)
  const piso = y(0)

  return (
    <div className="grafico" ref={ref}>
      {ancho > 0 && (
        <svg width={w} height={alto} onMouseLeave={() => setI(null)} role="img">
          <defs>{series.map((s, k) => <Rayas key={k} id={`${uid}r${k}`} color={s.color} />)}</defs>
          <Rejilla ticks={ticks} y={y} x0={m.iz} x1={w - m.de} formato={formatoEje} />
          {datos.map((d, k) => {
            const cx = m.iz + banda * k + banda / 2, x0 = cx - bw / 2
            const total = d.valores.reduce((a, b) => a + b, 0)
            const top = y(total)
            let acum = 0
            return (
              <g key={k} opacity={i == null || i === k ? 1 : 0.5} style={{ transition: 'opacity .2s' }}>
                <rect x={x0} y={m.ar} width={bw} height={piso - m.ar} rx={bw / 2} className="pista" />
                <clipPath id={`${uid}c${k}`}><rect x={x0} y={top} width={bw} height={piso - top} rx={bw / 2} /></clipPath>
                <g clipPath={`url(#${uid}c${k})`}>
                  {d.valores.map((v, s) => {
                    const y1 = y(acum + v), y0 = y(acum)
                    acum += v
                    return <rect key={s} x={x0} y={y1} width={bw} height={Math.max(0, y0 - y1)} fill={s === 0 ? `url(#${uid}r0)` : series[s].color} />
                  })}
                </g>
                <rect x={m.iz + banda * k} y={m.ar} width={banda} height={alto - m.ar - m.ab} fill="transparent" onMouseEnter={() => setI(k)} />
                {(k % paso === 0) && <text x={cx} y={alto - 8} textAnchor="middle" className="eje">{d.etiqueta}</text>}
              </g>
            )
          })}
        </svg>
      )}
      {i != null && (
        <Tooltip x={m.iz + banda * i + banda / 2} y={4} ancho={w}>
          <b>{etiquetaTip(datos[i])}</b>
          {series.map((s, k) => (
            <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}<em>{formato(datos[i].valores[k])}</em></span>
          ))}
        </Tooltip>
      )}
    </div>
  )
}

/** Dona gruesa con valor central; "Otros" con rayas. Pasar el cursor cambia el centro; clic selecciona. */
export function Dona({ items, total, etiquetaTotal, formato, seleccion, onSeleccion, tam = 200 }) {
  const [sobre, setSobre] = useState(null)
  const uid = useUid()
  const suma = items.reduce((a, b) => a + b.valor, 0)
  const R = tam / 2, grosor = Math.round(tam * 0.17), r = R - grosor / 2 - 6
  let ang = -Math.PI / 2
  const activo = sobre ?? seleccion
  const it = items.find((x) => x.nombre === activo)
  return (
    <div className="dona" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img">
        <defs>
          <pattern id={`${uid}o`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="#E4EAEA" /><rect width="2.5" height="7" fill="#C2CDCD" />
          </pattern>
          <filter id={`${uid}f`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0F3B3A" floodOpacity="0.12" />
          </filter>
        </defs>
        <g filter={`url(#${uid}f)`}>
          {items.map((x) => {
            const a = (x.valor / suma) * Math.PI * 2
            const hueco = items.length > 1 ? Math.min(0.05, a / 3) : 0
            const a0 = ang + hueco / 2, a1 = ang + a - hueco / 2
            ang += a
            const p = (t) => [R + r * Math.cos(t), R + r * Math.sin(t)]
            const [x0, y0] = p(a0), [x1, y1] = p(a1)
            const on = activo === x.nombre
            return (
              <path key={x.nombre} d={`M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`}
                fill="none" stroke={x.patron ? `url(#${uid}o)` : x.color} strokeWidth={on ? grosor + 8 : grosor}
                opacity={activo && !on ? 0.35 : 1} style={{ cursor: onSeleccion ? 'pointer' : 'default', transition: 'opacity .2s, stroke-width .2s' }}
                onMouseEnter={() => setSobre(x.nombre)} onMouseLeave={() => setSobre(null)}
                onClick={() => onSeleccion?.(seleccion === x.nombre ? null : x.nombre)} />
            )
          })}
        </g>
      </svg>
      <div className="dona-centro">
        <span>{it ? `${it.nombre} · ${Math.round((it.valor / suma) * 100)}%` : etiquetaTotal}</span>
        <strong>{it ? formato(it.valor) : total}</strong>
      </div>
    </div>
  )
}

/** Barras horizontales en HTML: nombre, cápsula y valor visibles. */
export function Barras({ items, formato, color = 'var(--c1)', max, onClic, activo }) {
  const tope = max ?? Math.max(...items.map((x) => x.valor))
  return (
    <ul className="barras">
      {items.map((x) => (
        <li key={x.nombre} className={onClic ? 'clic' + (activo === x.nombre ? ' on' : '') : ''} onClick={() => onClic?.(x.nombre)}>
          <span className="b-nombre">{x.nombre}</span>
          <span className="b-pista"><span style={{ width: `${Math.max(3, (x.valor / tope) * 100)}%`, '--color': x.color ?? color }} /></span>
          <span className="b-valor">{formato(x.valor)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Mini barras de las tarjetas: la última, resaltada. */
export function MiniBarras({ valores }) {
  const v = valores.filter((x) => x != null).slice(-6)
  if (v.length < 2) return null
  const mx = Math.max(...v), mn = Math.min(...v) * 0.85
  return (
    <div className="mini" aria-hidden>
      {v.map((x, k) => <span key={k} className={k === v.length - 1 ? 'ult' : ''} style={{ height: `${28 + ((x - mn) / (mx - mn || 1)) * 72}%` }} />)}
    </div>
  )
}
