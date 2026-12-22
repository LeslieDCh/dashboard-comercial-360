// Capturas de la web en computadora y celular para revisar el diseño.
// Uso: node capturas.mjs carpeta   (con la web en http://127.0.0.1:5186)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const BASE = process.env.URL || 'http://localhost:5186/'
const OUT = process.argv[2] || 'capturas'
mkdirSync(OUT, { recursive: true })
const ir = (n) => async (p) => { await p.locator('.lateral button', { hasText: n }).click(); await p.waitForTimeout(500) }
const vistas = [
  ['resumen', null],
  ['grupo', async (p) => { await p.locator('.lista li.clic').first().click(); await p.waitForTimeout(500) }],
  ['kpi', async (p) => { await p.locator('.heroe').first().click(); await p.waitForTimeout(600) }],
  ['clientes', ir('Clientes')],
  ['entregas', ir('Entregas')],
  ['nordeste-2018', async (p) => { await ir('Entregas')(p); await p.locator('.pildoras button', { hasText: '2018' }).click(); await p.selectOption('select', 'Nordeste'); await p.waitForTimeout(500) }],
]
const b = await chromium.launch()
for (const [disp, vp, mobile] of [['pc', { width: 1440, height: 900 }, false], ['cel', { width: 390, height: 844 }, true]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  for (const [n, accion] of vistas) {
    await p.goto('about:blank')
    await p.goto(BASE)
    await p.waitForLoadState('networkidle')
    await p.waitForTimeout(700)
    if (accion) await accion(p)
    await p.screenshot({ path: `${OUT}/${disp}-${n}.png`, fullPage: n !== 'kpi' })
  }
  console.log(disp, errs.length ? errs : 'sin errores')
  await p.close()
}
await b.close()
