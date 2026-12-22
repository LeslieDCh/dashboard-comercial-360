import { useEffect, useMemo, useState } from 'react'
import { Barras, Columnas, Dona, Lineas, MiniBarras } from './graficos.jsx'
import { METRICAS } from './metricas.js'
import { MES_CORTO, dec, entero, mesCorto, pct, reales } from './formato.js'

const REGIONES = ['Sudeste', 'Sur', 'Nordeste', 'Centro-Oeste', 'Norte']
// Colores de las marcas (validados para daltonismo) y fondos pastel de las tarjetas
const C = { agua: '#2F9E8F', lima: '#8CC152', rosa: '#E07A80', lavanda: '#7F86E3', durazno: '#E9A15F' }
const PALETA = [C.agua, C.lima, C.rosa, C.lavanda, C.durazno]
const PASTEL = ['#DDF1BD', '#A9DDD4', '#F6C6C8', '#C9CBF6', '#F8DBBD']
const OTROS = '#D5DCDC'
const REPO = 'https://github.com/LeslieDCh/dashboard-comercial-360'

const ICONOS = {
  resumen: <path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-4H4zM14 4v4h6V4z" />,
  clientes: <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.9M15.5 3.1a3.5 3.5 0 0 1 0 6.8" />,
  entregas: <path d="M2 6h11v10H2zM13 10h4l4 4v2h-8M6.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M17.5 19a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 8h.01" />,
  bolsa: <path d="M6 7h12l-1 13H7zM9 7V5a3 3 0 0 1 6 0v2" />,
  caja: <path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10" />,
  tendencia: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  reloj: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2" />,
  estrella: <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z" />,
  repetir: <path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />,
  recibo: <path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6" />,
  alerta: <path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0" />,
  cancelar: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15 9l-6 6M9 9l6 6" />,
  github: <path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.4a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.3 1.3a11.4 11.4 0 0 0-6 0C6.6 2.1 5.6 2.4 5.6 2.4a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.2 8.8c0 4.6 2.8 5.7 5.5 6a3 3 0 0 0-.8 2.3V21" />,
}
const Icono = ({ n, t = 20 }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONOS[n]}</svg>
)

const PAGINAS = [
  { id: 'resumen', nombre: 'Resumen' },
  { id: 'clientes', nombre: 'Clientes' },
  { id: 'entregas', nombre: 'Entregas' },
]

export default function App() {
  const [datos, setDatos] = useState(null)
  const [pagina, setPagina] = useState('resumen')
  const [anio, setAnio] = useState('todo')
  const [region, setRegion] = useState('todas')
  const [detalle, setDetalle] = useState(null)

  useEffect(() => {
    fetch('./datos.json').then((r) => r.json()).then(setDatos)
  }, [])
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setDetalle(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  // Colores fijos por grupo: los 5 grupos con más ventas en todo el periodo
  const colorGrupo = useMemo(() => {
    if (!datos) return {}
    const g = datos.vistas['todo|todas'].grupos
    return Object.fromEntries(g.map((x, i) => [x.grupo, PALETA[i] ?? null]))
  }, [datos])

  if (!datos) return <div className="cargando" />
  const v = datos.vistas[`${anio}|${region}`]
  const ctx = { v, anio, region, setRegion, abrir: setDetalle, colorGrupo, irA: setPagina }

  return (
    <div className="app">
      <nav className="lateral">
        <div className="marca"><span className="logo"><span /></span><b>Comercial <em>360°</em></b></div>
        <small className="seccion">Menú</small>
        {PAGINAS.map((p) => (
          <button key={p.id} className={'nav' + (pagina === p.id ? ' on' : '')} onClick={() => setPagina(p.id)} aria-label={p.nombre}>
            <span className="nav-ico"><Icono n={p.id} t={18} /></span><span className="nav-txt">{p.nombre}</span>
          </button>
        ))}
        <div className="lateral-pie">
          <button className="nav" onClick={() => setDetalle({ tipo: 'fuente' })} aria-label="Datos y modelo">
            <span className="nav-ico"><Icono n="info" t={18} /></span><span className="nav-txt">Datos</span>
          </button>
          <a className="nav" href={REPO} target="_blank" rel="noreferrer" aria-label="Código en GitHub">
            <span className="nav-ico"><Icono n="github" t={18} /></span><span className="nav-txt">Código</span>
          </a>
        </div>
      </nav>

      <main>
        <header className="cabecera">
          <div>
            <h1>{pagina === 'resumen' ? 'Dashboard comercial' : PAGINAS.find((p) => p.id === pagina).nombre}</h1>
            <p>Olist · e-commerce en Brasil · ene 2017 – ago 2018</p>
          </div>
          <div className="filtros">
            <div className="pildoras">
              {['todo', '2017', '2018'].map((a) => (
                <button key={a} className={anio === a ? 'on' : ''} onClick={() => setAnio(a)}>{a === 'todo' ? 'Todo' : a}</button>
              ))}
            </div>
            <label className="selector">
              <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Región">
                <option value="todas">Todas las regiones</option>
                {REGIONES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
          </div>
        </header>

        {pagina === 'resumen' && <Resumen {...ctx} />}
        {pagina === 'clientes' && <Clientes {...ctx} />}
        {pagina === 'entregas' && <Entregas {...ctx} />}
      </main>

      {detalle && <Detalle d={detalle} v={v} cerrar={() => setDetalle(null)} anio={anio} region={region} />}
    </div>
  )
}

/* ---------- piezas ---------- */

const ICONO_METRICA = {
  ventas: 'bolsa', pedidos: 'caja', crecimiento: 'tendencia', a_tiempo: 'reloj', nota: 'estrella', clientes: 'clientes',
  recompra: 'repetir', pedidos_recompra: 'repetir', ticket: 'recibo', dias: 'entregas', notas_bajas: 'alerta', cancelados: 'cancelar',
}
const SERIE_METRICA = { pedidos_recompra: 'recompra' }

function Kpi({ m, v, abrir, i }) {
  const M = METRICAS[m]
  const campo = SERIE_METRICA[m] ?? m
  const serie = v.mensual.map((x) => x[campo]).filter((x) => x != null)
  return (
    <button className="kpi" style={{ '--pastel': PASTEL[i % PASTEL.length] }} onClick={() => abrir({ tipo: 'metrica', m })}>
      <span className="kpi-ico"><Icono n={ICONO_METRICA[m]} t={16} /></span>
      <span className="kpi-nombre">{M.nombre}</span>
      <strong>{M.fmt(v.kpis[m])}</strong>
      {serie.length > 1 && <MiniBarras valores={serie} />}
    </button>
  )
}

function Tarjeta({ titulo, extra, children, clase = '' }) {
  return (
    <section className={`tarjeta ${clase}`}>
      {(titulo || extra) && <div className="t-cab"><h2>{titulo}</h2>{extra}</div>}
      {children}
    </section>
  )
}

const Leyenda = ({ items }) => (
  <div className="leyenda">{items.map(([n, c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}</div>
)

/* ---------- Resumen ---------- */

function Resumen({ v, anio, region, setRegion, abrir, colorGrupo, irA }) {
  const [grupo, setGrupo] = useState(null)
  const k = v.kpis
  const anios = anio === 'todo' ? ['2017', '2018'] : [anio]
  const series = anios.map((a, i) => ({
    nombre: a, color: a === '2018' ? C.agua : C.lavanda,
    valores: MES_CORTO.map((_, mi) => v.mensual.find((x) => x.mes === `${a}-${String(mi + 1).padStart(2, '0')}`)?.ventas ?? null),
  }))
  const hasta = anio === '2018' ? 8 : 12

  const grupos = []
  let otros = 0
  for (const g of v.grupos) colorGrupo[g.grupo] ? grupos.push({ nombre: g.grupo, valor: g.ventas, color: colorGrupo[g.grupo] }) : (otros += g.ventas)
  if (otros) grupos.push({ nombre: 'Otros', valor: otros, color: OTROS, patron: true })
  const gSel = v.grupos.find((g) => g.grupo === grupo)
  const entrega = Object.fromEntries(v.entrega.map((e) => [e.entrega, e.nota]))

  return (
    <div className="rejilla">
      <div className="fila kpis-resumen">
        {['ventas', 'pedidos', 'crecimiento', 'a_tiempo', 'nota'].map((m, i) => <Kpi key={m} m={m} v={v} abrir={abrir} i={i} />)}
      </div>

      <div className="fila dos-uno">
        <Tarjeta titulo="Ventas por mes" extra={anios.length > 1 && <Leyenda items={series.map((s) => [s.nombre, s.color])} />}>
          <Lineas series={series} etiquetas={MES_CORTO.slice(0, hasta)} formato={(x) => reales(x, 2)} formatoEje={(x) => reales(x, 1)}
            alto={250} />
        </Tarjeta>
        <Tarjeta titulo={gSel ? gSel.grupo : 'Ventas por grupo'}
          extra={gSel && <button className="volver" onClick={() => setGrupo(null)}>×</button>}>
          <div className="grupo">
            <Dona items={grupos} total={reales(k.ventas)} etiquetaTotal="Total" formato={(x) => reales(x)} tam={164}
              seleccion={grupo} onSeleccion={(g) => setGrupo(g === 'Otros' ? null : g)} />
            {gSel ? (
              <ul className="lista">
                {gSel.categorias.slice(0, 5).map((c) => (
                  <li key={c.categoria}>
                    <i className="punto" style={{ background: colorGrupo[gSel.grupo] }} />
                    <span>{c.categoria}<small>{entero(c.items)} ítems</small></span>
                    <b>{reales(c.ventas)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="lista">
                {grupos.map((g) => (
                  <li key={g.nombre} className={g.nombre !== 'Otros' ? 'clic' : ''} onClick={() => g.nombre !== 'Otros' && setGrupo(g.nombre)}>
                    <i className={`punto${g.patron ? " rayas" : ""}`} style={g.patron ? undefined : { background: g.color }} />
                    <span>{g.nombre}</span>
                    <b>{pct(g.valor / k.ventas, 0)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Tarjeta>
      </div>

      <div className="fila dos-uno">
        <Tarjeta titulo="Ventas por región" extra={region !== 'todas' && <button className="chip" onClick={() => setRegion('todas')}>{region} ×</button>}>
          <Barras items={v.regiones.map((r) => ({ nombre: r.region, valor: r.ventas }))} formato={(x) => reales(x)} color={C.agua}
            onClic={(r) => setRegion(region === r ? 'todas' : r)} activo={region} />
        </Tarjeta>
        <button className="insight" onClick={() => irA('entregas')}>
          <span className="insight-fig" aria-hidden><span /><span /><span /></span>
          <span className="insight-num">{dec(entrega['A tiempo'] ?? 0, 2)} <em>vs</em> {dec(entrega['Con retraso'] ?? 0, 2)}</span>
          <span className="insight-txt">Nota de los pedidos a tiempo vs con retraso</span>
          <span className="insight-ir">Ver entregas →</span>
        </button>
      </div>
    </div>
  )
}

/* ---------- Clientes ---------- */

function Clientes({ v, region, setRegion, abrir }) {
  const meses = v.mensual.map((x) => ({ etiqueta: mesCorto(x.mes), mes: x.mes, valores: [x.nuevos, x.recompra] }))
  const top = v.estados.slice(0, 8)
  return (
    <div className="rejilla">
      <div className="fila kpis-4">
        {['clientes', 'recompra', 'pedidos_recompra', 'ticket'].map((m, i) => <Kpi key={m} m={m} v={v} abrir={abrir} i={i} />)}
      </div>
      <div className="fila dos-uno">
        <Tarjeta titulo="Pedidos por mes" extra={<Leyenda items={[['Clientes nuevos', C.agua], ['Recompra', C.lima]]} />}>
          <Columnas datos={meses} series={[{ nombre: 'Clientes nuevos', color: C.agua }, { nombre: 'Recompra', color: C.lima }]}
            formato={entero} formatoEje={(x) => (x >= 1000 ? `${dec(x / 1000, x % 1000 ? 1 : 0)} mil` : entero(x))} alto={250}
            cadaEtiqueta={meses.length > 12 ? 3 : 2} etiquetaTip={(d) => mesCorto(d.mes)} />
        </Tarjeta>
        <Tarjeta titulo="Estados con más ventas">
          <Barras items={top.map((e) => ({ nombre: e.estado, valor: e.ventas }))} formato={(x) => reales(x)} color={C.lavanda} />
        </Tarjeta>
      </div>
      <Tarjeta titulo="Por región">
        <div className="tabla-envoltura">
          <table className="tabla">
            <thead><tr><th>Región</th><th>Clientes</th><th>Pedidos</th><th>Ticket</th><th>Flete / ventas</th><th>Días de entrega</th></tr></thead>
            <tbody>
              {v.regiones.map((r) => (
                <tr key={r.region} className={region === r.region ? 'on' : ''} onClick={() => setRegion(region === r.region ? 'todas' : r.region)}>
                  <td><i className="punto" />{r.region}</td>
                  <td>{entero(r.clientes)}</td><td>{entero(r.pedidos)}</td><td>R$ {dec(r.ticket, 2)}</td>
                  <td><span className={`etq ${r.flete_pct > 0.2 ? 'alta' : ''}`}>{pct(r.flete_pct)}</span></td>
                  <td><span className={`etq ${r.dias > 15 ? 'alta' : ''}`}>{dec(r.dias, 1)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </div>
  )
}

/* ---------- Entregas ---------- */

const COLOR_ENTREGA = { 'A tiempo': C.agua, 'Con retraso': C.durazno, 'Sin entregar': C.rosa }
const COLOR_PAGO = { 'Tarjeta de crédito': C.agua, Boleto: C.lima, Vale: C.lavanda, 'Tarjeta de débito': C.durazno }

function Entregas({ v, abrir }) {
  const lentos = [...v.estados].filter((e) => e.dias != null).sort((a, b) => b.dias - a.dias).slice(0, 7)
  const maxNotas = Math.max(...v.notas.map((n) => n.pedidos))
  const totalNotas = v.notas.reduce((a, b) => a + b.pedidos, 0)
  return (
    <div className="rejilla">
      <div className="fila kpis-5">
        {['dias', 'a_tiempo', 'nota', 'notas_bajas', 'cancelados'].map((m, i) => <Kpi key={m} m={m} v={v} abrir={abrir} i={i} />)}
      </div>
      <div className="fila uno-dos">
        <Tarjeta titulo="Nota según la entrega">
          <div className="columnas-html">
            {v.entrega.map((e) => (
              <div key={e.entrega} title={`${entero(e.pedidos)} pedidos`}>
                <b>{dec(e.nota, 2)}</b>
                <span className="col-pista"><span style={{ height: `${(e.nota / 5) * 100}%`, '--color': COLOR_ENTREGA[e.entrega] }} /></span>
                <small>{e.entrega}</small>
              </div>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta titulo="Entregas a tiempo por mes">
          <Lineas series={[{ nombre: 'A tiempo', color: C.lavanda, valores: v.mensual.map((x) => x.a_tiempo) }]}
            etiquetas={v.mensual.map((x) => mesCorto(x.mes))} formato={(x) => pct(x)} formatoEje={(x) => pct(x, 0)}
            min="auto" alto={250} cadaEtiqueta={v.mensual.length > 12 ? 3 : 2} />
        </Tarjeta>
      </div>
      <div className="fila tres">
        <Tarjeta titulo="Estados más lentos">
          <Barras items={lentos.map((e) => ({ nombre: e.estado, valor: e.dias }))} formato={(x) => `${dec(x, 1)} d`} color={C.durazno} />
        </Tarjeta>
        <Tarjeta titulo="Medio de pago">
          <div className="pago">
            <Dona items={v.pago.map((p) => ({ nombre: p.medio, valor: p.pedidos, color: COLOR_PAGO[p.medio] ?? OTROS }))}
              total={entero(v.pago.reduce((a, b) => a + b.pedidos, 0))} etiquetaTotal="Pedidos" formato={entero} tam={176} />
            <Leyenda items={v.pago.map((p) => [p.medio, COLOR_PAGO[p.medio] ?? OTROS])} />
          </div>
        </Tarjeta>
        <Tarjeta titulo="Reseñas">
          <ul className="estrellas">
            {[...v.notas].reverse().map((n) => (
              <li key={n.nota}>
                <span>{'★'.repeat(n.nota)}<em>{'★'.repeat(5 - n.nota)}</em></span>
                <span className="b-pista"><span style={{ width: `${(n.pedidos / maxNotas) * 100}%`, '--color': n.nota <= 2 ? C.rosa : n.nota === 3 ? C.durazno : C.agua }} /></span>
                <b>{pct(n.pedidos / totalNotas, 0)}</b>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </div>
  )
}

/* ---------- Panel de detalle ---------- */

function Detalle({ d, v, cerrar, anio, region }) {
  const filtro = `${anio === 'todo' ? '2017–2018' : anio} · ${region === 'todas' ? 'todas las regiones' : region}`
  let cuerpo
  if (d.tipo === 'fuente') {
    cuerpo = (
      <>
        <span className="d-eti">Datos y modelo</span>
        <h3>Olist Brazilian E-Commerce</h3>
        <p>99,441 pedidos reales y anonimizados de un marketplace brasileño. Se usan 20 meses completos.</p>
        <div className="esquema">
          {['Calendario', 'Clientes', 'Pedidos', 'Ventas', 'Productos', 'Vendedores'].map((t) => <span key={t} className={t === 'Ventas' || t === 'Pedidos' ? 'hecho' : ''}>{t}</span>)}
        </div>
        <p className="tenue">Modelo en estrella en Power BI (TMDL) con 19 medidas DAX. Esta web usa los mismos cálculos, precalculados en Python y validados contra el modelo.</p>
        <p className="tenue">Licencia de los datos: CC BY-NC-SA 4.0 · Kaggle.</p>
      </>
    )
  } else {
    const M = METRICAS[d.m]
    const porRegion = M.region && v.regiones.map((r) => ({ nombre: r.region, valor: r[M.region] }))
    cuerpo = (
      <>
        <span className="d-eti">{filtro}</span>
        <h3>{M.nombre}</h3>
        <strong className="d-valor">{M.fmt(v.kpis[d.m])}</strong>
        {M.exacto && <span className="tenue">{M.exacto(v.kpis[d.m])}</span>}
        <p>{M.def}</p>
        {porRegion && porRegion.length > 1 && (
          <>
            <span className="d-sub">Por región</span>
            <Barras items={[...porRegion].sort((a, b) => (M.menorMejor ? a.valor - b.valor : b.valor - a.valor))} formato={M.fmt} />
          </>
        )}
        <span className="d-sub">Medida DAX</span>
        <pre>{M.dax}</pre>
      </>
    )
  }
  return (
    <div className="velo" onClick={cerrar}>
      <aside className="panel" onClick={(e) => e.stopPropagation()}>
        <button className="cerrar" onClick={cerrar} aria-label="Cerrar">×</button>
        {cuerpo}
      </aside>
    </div>
  )
}
