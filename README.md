# Dashboard Comercial 360°

**Dashboard de ventas, clientes y entregas de un e-commerce real, hecho en Power BI y también publicado como web.** Usa los datos públicos de Olist, un marketplace de Brasil: 97,910 pedidos entre enero de 2017 y agosto de 2018. El modelo en estrella y las 19 medidas DAX están guardados como texto (PBIP), así que se pueden revisar en GitHub. La versión web usa las mismas definiciones y sus cifras se validaron contra el modelo.

![Recorrido por la versión web](media/demo.gif)

[Ver la web](https://lesliedch.github.io/dashboard-comercial-360/) · [Video de demostración (65 s)](media/demo.mp4) · [Dashboard de Power BI en PDF](media/dashboard-powerbi.pdf) · [Medidas DAX](powerbi/DashboardComercial.SemanticModel/definition/tables)

---

## Hallazgos

| Indicador | Valor |
|---|---:|
| Ventas (sin flete) | R$ 13.45 M |
| Pedidos válidos | 97,910 |
| Ticket promedio | R$ 137.37 |
| Crecimiento ene–ago 2018 vs ene–ago 2017 | **+138.3 %** |
| Entregas a tiempo | 93.2 % |
| Nota promedio de las reseñas | 4.09 de 5 |
| Clientes que vuelven a comprar | **3.0 %** |

- **Un retraso le cuesta casi 2 puntos de nota.** Los pedidos entregados a tiempo tienen una nota promedio de **4.29**; los que llegan tarde, **2.27**; los que no llegan, 1.75.
- **Casi nadie repite.** De 94,707 clientes, solo el 3 % hizo más de un pedido. El crecimiento viene de clientes nuevos.
- **El Sudeste concentra el 65 % de las ventas** y recibe sus pedidos en 10.7 días. El Nordeste espera 19.9 días y paga un flete del 21.7 % del valor del producto (Sudeste: 15.2 %).
- **Marzo de 2018 fue el peor mes en entregas:** solo el 81 % llegó a tiempo, frente al 93 % del periodo.
- **Hogar, y Regalos y juguetes** suman el 45 % de las ventas.

## Power BI

Tres páginas con filtros de año y región: **Resumen**, **Clientes** y **Entregas y satisfacción**.

![Página Resumen en Power BI](media/powerbi-1.png)

<p>
  <img src="media/powerbi-2.png" width="49%" alt="Página Clientes en Power BI">
  <img src="media/powerbi-3.png" width="49%" alt="Página Entregas y satisfacción en Power BI">
</p>

**Modelo en estrella.** Dos tablas de hechos (pedidos e ítems vendidos) y cuatro dimensiones:

```mermaid
erDiagram
  Calendario ||--o{ Pedidos : fecha
  Clientes ||--o{ Pedidos : cliente_id
  Pedidos ||--o{ Ventas : pedido_id
  Productos ||--o{ Ventas : producto_id
  Vendedores ||--o{ Ventas : vendedor_id
```

**Medidas DAX** (19 en total). Algunas de ellas:

```dax
Pedidos = CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[valido] = TRUE () )

Crecimiento 2018 (ene-ago) =
DIVIDE (
    CALCULATE ( [Ventas], Calendario[Año] = 2018 ),
    CALCULATE ( [Ventas], Calendario[Año] = 2017, Calendario[MesNum] <= 8 )
) - 1

Clientes con recompra % =
DIVIDE ( COUNTROWS ( FILTER ( Clientes, [Pedidos] > 1 ) ), [Clientes] )

Notas 1 y 2 % =
DIVIDE (
    CALCULATE ( COUNTROWS ( Pedidos ), Pedidos[Nota] IN { 1, 2 } ),
    CALCULATE ( COUNTROWS ( Pedidos ), NOT ISBLANK ( Pedidos[Nota] ) )
)
```

- El crecimiento compara los mismos meses (enero a agosto), porque 2018 termina en agosto.
- Las notas 1 y 2 usan `IN { 1, 2 }` y no `<= 2`: en DAX un valor vacío cuenta como menor o igual a 2, y eso sumaba los pedidos sin reseña.

## Versión web

La misma lectura en una página que se abre desde cualquier navegador. Los gráficos muestran el detalle al pasar el cursor. Al hacer clic en un indicador se abre su definición, el desglose por región y la medida DAX. Al hacer clic en un grupo se ven sus categorías, y al hacer clic en una región se filtra todo el tablero.

<p>
  <img src="media/web-resumen.png" width="49%" alt="Resumen en la web">
  <img src="media/web-detalle.png" width="49%" alt="Detalle de un indicador con su medida DAX">
</p>
<p>
  <img src="media/web-entregas.png" width="49%" alt="Entregas en la web">
  <img src="media/web-clientes.png" width="49%" alt="Clientes en la web">
</p>

## Cómo está hecho

```mermaid
flowchart LR
  K[CSV de Olist<br/>Kaggle] --> P[preparar.py<br/>DuckDB] --> M[(Modelo en estrella<br/>data/modelo)]
  M --> G[generar_pbip.py] --> PBI[Power BI<br/>TMDL + PBIR]
  M --> E[exportar_web.py] --> J[datos.json] --> W[Web en React]
  PBI -. mismas cifras .- W
```

1. **Limpieza** (`pipeline/preparar.py`). Se usan 20 meses completos: los bordes del dataset casi no tienen pedidos. Los pedidos cancelados o no disponibles (1,182) se excluyen de las ventas, pero se cuentan para la tasa de cancelación. Cada pedido conserva su última reseña y su medio de pago principal. Se numera la compra de cada cliente para separar clientes nuevos y recompra. Las categorías y los estados se traducen al español y se agrupan; los identificadores originales se cambian por enteros. El script se detiene si encuentra pedidos duplicados o ventas sin producto, cliente o vendedor.
2. **Power BI** (`powerbi/generar_pbip.py`). Genera el proyecto en formato PBIP: el modelo en TMDL (tablas, relaciones, medidas y formatos) y el informe en PBIR (páginas, visuales y tema). Al ser texto, cada cambio del dashboard se ve en el historial de Git.
3. **Web** (`pipeline/exportar_web.py` y `web/`). Precalcula las 18 combinaciones de año y región con las mismas definiciones que las medidas DAX. La web está hecha en React y Vite, con gráficos en SVG y sin librerías de gráficos.

**Validación.** Las cifras se consultaron en el modelo de Power BI con DAX y se compararon con las de Python:

| Medida | Power BI (DAX) | Python | 2018 · Nordeste (ambos) |
|---|---:|---:|---:|
| Ventas | 13,449,529.68 | 13,449,529.68 | 804,540.96 |
| Clientes | 94,707 | 94,707 | 4,711 |
| Clientes con recompra % | 3.04 % | 3.04 % | 1.61 % |
| Días de entrega | 12.48 | 12.48 | 19.44 |
| Nota promedio | 4.09 | 4.09 | 3.88 |
| Notas 1 y 2 % | 14.63 % | 14.63 % | 19.26 % |

`exportar_web.py` vuelve a comprobar los totales cada vez que se ejecuta.

| Capa | Tecnología |
|---|---|
| Datos | Python, DuckDB |
| Modelo y dashboard | Power BI Desktop, DAX, TMDL, PBIR |
| Web | React 19, Vite, SVG |
| Capturas y video | Playwright, ffmpeg |

## Cómo abrirlo

**Web:** [lesliedch.github.io/dashboard-comercial-360](https://lesliedch.github.io/dashboard-comercial-360/). Para correrla en local: `cd web`, `npm install` y `npm run dev`.

**Power BI** (Windows, Power BI Desktop y Python 3.11+):

1. `pip install -r requirements.txt`
2. Doble clic en **`abrir_powerbi.bat`**. Apunta el modelo a la carpeta `data/modelo` de tu equipo y abre el proyecto.
3. En Power BI Desktop: **Inicio → Actualizar**.

Los CSV del modelo ya están en `data/modelo`. Para rehacerlos desde cero, descarga el [dataset de Kaggle](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) como `data/raw/olist.zip` y ejecuta `python pipeline/preparar.py`.

## Estructura

```
pipeline/   limpieza y modelo en estrella (preparar.py), catálogos y exportación para la web
data/       modelo en estrella en CSV
powerbi/    proyecto PBIP (modelo TMDL e informe PBIR) y su generador
web/        versión web en React
media/      capturas, PDF del dashboard, video y GIF
tools/      capturas y video con Playwright
```

---

Leslie Díaz · Datos: [Olist Brazilian E-Commerce](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) (Kaggle) · CC BY-NC-SA 4.0
