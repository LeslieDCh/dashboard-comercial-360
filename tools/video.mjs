// Graba la demostración (60-90 s) con Playwright: textos en pantalla y cursor visible.
// Uso: node video.mjs        (con la web en http://localhost:5186: npx vite preview --port 5186)
//      node video.mjs gif    (recorrido corto para el GIF)
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = process.env.URL || 'http://localhost:5186/'
const OUT = fileURLToPath(new URL('../media/', import.meta.url))
const TMP = join(OUT, 'tmp')
const SOLO_GIF = process.argv[2] === 'gif'
const W = 1440, H = 900
const png = (n) => 'data:image/png;base64,' + readFileSync(join(OUT, n)).toString('base64')
mkdirSync(TMP, { recursive: true })

const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } } })
const p = await ctx.newPage()
const K = 0.8
const espera = (ms) => p.waitForTimeout(Math.round(ms * K))

const capa = () => p.evaluate(() => {
  if (document.getElementById('demo-css')) return
  const st = document.createElement('style'); st.id = 'demo-css'
  st.textContent = `
  #demo-cursor{position:fixed;z-index:99999;width:22px;height:22px;border-radius:50%;pointer-events:none;
    background:rgba(27,30,60,.85);border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);transform:translate(-50%,-50%);transition:width .15s,height .15s}
  #demo-cursor.click{width:34px;height:34px;background:rgba(46,196,182,.85)}
  #demo-cap{position:fixed;z-index:99998;left:50%;bottom:30px;transform:translate(-50%,20px);opacity:0;transition:all .45s cubic-bezier(.2,.8,.2,1);
    background:#1B1E3C;color:#fff;padding:15px 26px;border-radius:999px;font:600 20px 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:-.01em;
    box-shadow:0 20px 40px -12px rgba(0,0,0,.45);white-space:nowrap;display:flex;gap:12px;align-items:center;pointer-events:none}
  #demo-cap.on{opacity:1;transform:translate(-50%,0)}
  #demo-cap i{width:12px;height:12px;border-radius:50%;background:#2EC4B6;flex:none}
  #demo-title{position:fixed;inset:0;z-index:100000;display:grid;place-content:center;text-align:center;gap:18px;
    background:radial-gradient(120% 90% at 85% 100%,#0D9488 0%,#3730A3 45%,#1E1B4B 100%);opacity:0;transition:opacity .6s;pointer-events:none;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
  #demo-title.on{opacity:1}
  #demo-title h1{font-size:66px;font-weight:800;letter-spacing:-.04em;margin:0;color:#fff}
  #demo-title h1 span{color:#5EEAD4}
  #demo-title p{font-size:25px;font-weight:500;color:rgba(255,255,255,.8);margin:0}
  #demo-title .tag{justify-self:center;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);color:#fff;font-weight:600;padding:10px 22px;border-radius:999px;font-size:17px}`
  document.head.appendChild(st)
  const cur = document.createElement('div'); cur.id = 'demo-cursor'; cur.style.left = '720px'; cur.style.top = '450px'; document.body.appendChild(cur)
  const cap = document.createElement('div'); cap.id = 'demo-cap'; cap.innerHTML = '<i></i><span></span>'; document.body.appendChild(cap)
  const t = document.createElement('div'); t.id = 'demo-title'; document.body.appendChild(t)
  addEventListener('mousemove', (e) => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', () => cur.classList.add('click'), true); addEventListener('mouseup', () => cur.classList.remove('click'), true)
})
const texto = async (t) => {
  await p.evaluate((t) => {
    const c = document.getElementById('demo-cap'); c.classList.remove('on')
    setTimeout(() => { c.querySelector('span').textContent = t; if (t) c.classList.add('on') }, t ? 250 : 0)
  }, t)
  await espera(400)
}
const titulo = async (html, ms) => {
  await p.evaluate((h) => { const t = document.getElementById('demo-title'); t.innerHTML = h; t.classList.add('on') }, html)
  await espera(ms)
  await p.evaluate(() => document.getElementById('demo-title').classList.remove('on'))
  await espera(700)
}
const mover = async (x, y, ms = 700) => { await p.mouse.move(x, y, { steps: Math.max(8, Math.round(ms * K / 16)) }) }
const centro = async (loc) => { const bb = await loc.boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 } }
const clic = async (loc, ms = 650) => { await loc.scrollIntoViewIfNeeded(); const q = await centro(loc); await mover(q.x, q.y, ms); await espera(150); await p.mouse.down(); await espera(90); await p.mouse.up(); await espera(250) }
const scroll = async (dy, pasos = 30) => { for (let i = 0; i < pasos; i++) { await p.mouse.wheel(0, dy / pasos); await espera(22) } }
const pagina = (n) => clic(p.locator('.lateral button', { hasText: n }), 600)
const recorrerLinea = async (sel, desde, hasta, y) => {
  const bb = await p.locator(sel).first().boundingBox()
  for (let k = 0; k <= 12; k++) { await mover(bb.x + bb.width * (desde + ((hasta - desde) * k) / 12), bb.y + y, 160) }
}

async function powerbi(img, cap, ms) {
  await p.setContent(`<html><body style="margin:0;background:#E3E6F3;display:grid;place-items:center;height:100vh">
    <img src="${img}" style="max-width:96vw;max-height:94vh;border-radius:14px;box-shadow:0 30px 60px -30px rgba(55,48,163,.5)"></body></html>`)
  await capa(); await texto(cap); await espera(ms)
}

await p.goto(WEB); await p.waitForSelector('.heroe'); await capa()

if (SOLO_GIF) {
  await espera(600)
  await recorrerLinea('.tarjeta .grafico', 0.1, 0.85, 120)
  await clic(p.locator('.lista li.clic').first()); await espera(1500)
  await clic(p.locator('.volver'), 400); await espera(300)
  await clic(p.locator('.pildoras button', { hasText: '2018' })); await espera(1200)
  await p.selectOption('.selector select', 'Nordeste'); await espera(1400)
  await pagina('Entregas'); await espera(1800)
  await clic(p.locator('.kpi').first()); await espera(2400)
} else {
  // 1. Portada
  await titulo('<span class="tag">Power BI · DAX · Python · DuckDB · React</span><h1>Dashboard Comercial <span>360°</span></h1><p>Ventas, clientes y entregas de un e-commerce real: 97,910 pedidos</p>', 3800)

  // 2. Power BI
  await powerbi(png('powerbi-1.png'), 'Modelo en estrella en Power BI: 6 tablas, 19 medidas DAX, 3 páginas', 3600)
  await powerbi(png('powerbi-3.png'), 'Entregas y satisfacción: la nota cae cuando el pedido llega tarde', 3200)

  // 3. Web: resumen
  await p.goto(WEB); await p.waitForSelector('.heroe'); await capa()
  await texto('La misma lectura en una web: R$ 13.4 M en ventas y +138% en 2018')
  await mover(260, 180, 800); await espera(1400)
  await recorrerLinea('.tarjeta .grafico', 0.08, 0.9, 140)
  await espera(800)
  await texto('Clic en un grupo para ver sus categorías')
  await clic(p.locator('.lista li.clic').first()); await espera(2400)
  await clic(p.locator('.volver'), 400); await espera(400)

  // 4. Filtros
  await texto('Filtros por año y región: todo se recalcula')
  await clic(p.locator('.pildoras button', { hasText: '2018' })); await espera(1400)
  await clic(p.locator('.barras li', { hasText: 'Nordeste' })); await espera(2200)
  await mover(700, 170, 700); await espera(900)

  // 5. Detalle con DAX
  await texto('Cada indicador muestra su definición, el desglose y la medida DAX')
  await clic(p.locator('.heroe').first()); await espera(3600)
  await p.keyboard.press('Escape'); await espera(500)
  await clic(p.locator('.pildoras button', { hasText: 'Todo' }), 500)
  await p.selectOption('.selector select', 'todas'); await espera(700)

  // 6. Entregas
  await pagina('Entregas'); await espera(600)
  await texto('A tiempo: nota 4.29 · con retraso: 2.27')
  await mover(360, 430, 800); await espera(2400)
  await texto('Marzo de 2018: las entregas a tiempo caen al 81%')
  await recorrerLinea('.uno-dos .grafico', 0.55, 0.78, 190)
  await espera(1600)
  await texto('Roraima, Amapá y Amazonas esperan más del doble que el promedio')
  await mover(330, 720, 800); await espera(2400)

  // 7. Clientes
  await pagina('Clientes'); await espera(600)
  await texto('Solo el 3% de los clientes vuelve a comprar')
  await mover(600, 150, 800); await espera(1800)
  await scroll(500, 30); await espera(600)
  await texto('Norte y Nordeste: más flete y más días de entrega')
  await mover(1080, 700, 800); await espera(2800)
  await texto('')

  // 8. Cierre
  await titulo('<h1>Dashboard Comercial <span>360°</span></h1><p>Power BI (PBIP · TMDL) · DAX · Python · DuckDB · React</p><p style="font-size:19px">Datos: Olist Brazilian E-Commerce (Kaggle) · ene 2017 – ago 2018</p>', 3800)
}

await p.close(); await ctx.close(); await b.close()
const f = readdirSync(TMP).find((x) => x.endsWith('.webm'))
const nombre = SOLO_GIF ? 'gif.webm' : 'demo.webm'
renameSync(join(TMP, f), join(OUT, nombre))
rmSync(TMP, { recursive: true, force: true })
console.log('Video:', join(OUT, nombre))
