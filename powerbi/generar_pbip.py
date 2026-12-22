"""Genera el proyecto de Power BI (PBIP) en texto: modelo en TMDL e informe en PBIR.

Uso: python powerbi/generar_pbip.py [--carpeta RUTA]
Escribe powerbi/DashboardComercial.pbip y sus carpetas .SemanticModel y .Report.
La carpeta de datos (parámetro CarpetaDatos) es la ruta local de data/modelo, o la que se pase con --carpeta.
"""
import json
import sys
import shutil
import uuid
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
NOMBRE = "DashboardComercial"
MODELO = AQUI / f"{NOMBRE}.SemanticModel"
INFORME = AQUI / f"{NOMBRE}.Report"
DATOS = RAIZ / "data" / "modelo"
ESQ = "https://developer.microsoft.com/json-schemas/fabric"

# ------------------------------------------------------------------ modelo

# columna: (nombre visible, columna del CSV, tipo, opciones)
TIPOS = {"int": ("int64", "Int64.Type"), "num": ("double", "type number"), "txt": ("string", "type text"),
         "fecha": ("dateTime", "type date"), "bool": ("boolean", "type logical")}

TABLAS = {
    "Pedidos": ("pedidos.csv", [
        ("pedido_id", "pedido_id", "int", {"oculta": True}),
        ("cliente_id", "cliente_id", "int", {"oculta": True}),
        ("fecha", "fecha", "fecha", {"oculta": True}),
        ("Estado del pedido", "estado_pedido", "txt", {}),
        ("valido", "valido", "bool", {"oculta": True}),
        ("entregado", "entregado", "bool", {"oculta": True}),
        ("dias_entrega", "dias_entrega", "int", {"oculta": True}),
        ("dias_prometidos", "dias_prometidos", "int", {"oculta": True}),
        ("a_tiempo", "a_tiempo", "bool", {"oculta": True}),
        ("Entrega", "entrega", "txt", {}),
        ("Nota", "nota", "int", {}),
        ("Medio de pago", "medio_pago", "txt", {}),
        ("Cuotas", "cuotas", "int", {}),
        ("Monto pagado", "monto_pagado", "num", {"formato": '"R$ "#,0.00'}),
        ("compra_n", "compra_n", "int", {"oculta": True}),
    ]),
    "Ventas": ("ventas.csv", [
        ("pedido_id", "pedido_id", "int", {"oculta": True}),
        ("item", "item", "int", {"oculta": True}),
        ("fecha", "fecha", "fecha", {"oculta": True}),
        ("producto_id", "producto_id", "int", {"oculta": True}),
        ("vendedor_id", "vendedor_id", "int", {"oculta": True}),
        ("cliente_id", "cliente_id", "int", {"oculta": True}),
        ("precio_item", "precio", "num", {"oculta": True, "formato": '"R$ "#,0.00'}),
        ("flete_item", "flete", "num", {"oculta": True, "formato": '"R$ "#,0.00'}),
    ]),
    "Productos": ("productos.csv", [
        ("producto_id", "producto_id", "int", {"oculta": True}),
        ("Categoría", "categoria", "txt", {}),
        ("Grupo", "grupo", "txt", {}),
        ("Peso (g)", "peso_g", "int", {}),
        ("Fotos", "fotos", "int", {}),
    ]),
    "Clientes": ("clientes.csv", [
        ("cliente_id", "cliente_id", "int", {"oculta": True}),
        ("Ciudad", "ciudad", "txt", {}),
        ("UF", "uf", "txt", {}),
        ("Estado", "estado", "txt", {}),
        ("Región", "region", "txt", {}),
    ]),
    "Vendedores": ("vendedores.csv", [
        ("vendedor_id", "vendedor_id", "int", {"oculta": True}),
        ("Ciudad del vendedor", "ciudad", "txt", {}),
        ("UF del vendedor", "uf", "txt", {}),
        ("Estado del vendedor", "estado", "txt", {}),
        ("Región del vendedor", "region", "txt", {}),
    ]),
    "Calendario": ("calendario.csv", [
        ("Fecha", "fecha", "fecha", {"clave": True}),
        ("Año", "anio", "int", {"resumen": "none", "formato": "0"}),
        ("MesNum", "mes_num", "int", {"oculta": True, "resumen": "none"}),
        ("Mes", "mes", "txt", {"ordenar": "MesNum"}),
        ("Año-mes", "anio_mes", "txt", {}),
        ("Trimestre", "trimestre", "txt", {}),
    ]),
}

R = '"R$ "#,0'
MEDIDAS = {
    "Ventas": [
        ("Ventas", "SUM(Ventas[precio_item])", R, "Ventas"),
        ("Flete", "SUM(Ventas[flete_item])", R, "Ventas"),
        ("Ítems vendidos", "COUNTROWS(Ventas)", "#,0", "Ventas"),
        ("Ventas año anterior", "CALCULATE([Ventas], SAMEPERIODLASTYEAR(Calendario[Fecha]))", R, "Ventas"),
        ("Var. ventas %", "DIVIDE([Ventas] - [Ventas año anterior], [Ventas año anterior])", "+0.0%;-0.0%;0.0%", "Ventas"),
        ("Crecimiento 2018 (ene-ago)", "DIVIDE(CALCULATE([Ventas], Calendario[Año] = 2018), CALCULATE([Ventas], Calendario[Año] = 2017, Calendario[MesNum] <= 8)) - 1", "+0.0%;-0.0%;0.0%", "Ventas"),
        ("Flete sobre ventas %", "DIVIDE([Flete], [Ventas])", "0.0%", "Ventas"),
    ],
    "Pedidos": [
        ("Pedidos", "CALCULATE(COUNTROWS(Pedidos), Pedidos[valido] = TRUE())", "#,0", "Pedidos"),
        ("Ticket promedio", "DIVIDE([Ventas], [Pedidos])", '"R$ "#,0.00', "Pedidos"),
        ("Pedidos cancelados %", "DIVIDE(CALCULATE(COUNTROWS(Pedidos), Pedidos[valido] = FALSE()), COUNTROWS(Pedidos))", "0.0%", "Pedidos"),
        ("Clientes", "CALCULATE(DISTINCTCOUNT(Pedidos[cliente_id]), Pedidos[valido] = TRUE())", "#,0", "Clientes"),
        ("Clientes nuevos", "CALCULATE(DISTINCTCOUNT(Pedidos[cliente_id]), Pedidos[compra_n] = 1)", "#,0", "Clientes"),
        ("Pedidos de clientes nuevos", "CALCULATE([Pedidos], Pedidos[compra_n] = 1)", "#,0", "Clientes"),
        ("Pedidos de recompra", "CALCULATE([Pedidos], Pedidos[compra_n] > 1)", "#,0", "Clientes"),
        ("Clientes con recompra %", "DIVIDE(COUNTROWS(FILTER(Clientes, [Pedidos] > 1)), [Clientes])", "0.0%", "Clientes"),
        ("Días de entrega", "CALCULATE(AVERAGE(Pedidos[dias_entrega]), Pedidos[entregado] = TRUE())", "0.0", "Entregas"),
        ("Entregas a tiempo %", "DIVIDE(CALCULATE(COUNTROWS(Pedidos), Pedidos[a_tiempo] = TRUE()), CALCULATE(COUNTROWS(Pedidos), Pedidos[entregado] = TRUE()))", "0.0%", "Entregas"),
        ("Nota promedio", "AVERAGE(Pedidos[Nota])", "0.00", "Satisfacción"),
        ("Notas 1 y 2 %", "DIVIDE(CALCULATE(COUNTROWS(Pedidos), Pedidos[Nota] IN {1, 2}), CALCULATE(COUNTROWS(Pedidos), NOT ISBLANK(Pedidos[Nota])))", "0.0%", "Satisfacción"),
    ],
}

RELACIONES = [
    ("Ventas", "pedido_id", "Pedidos", "pedido_id"),
    ("Ventas", "producto_id", "Productos", "producto_id"),
    ("Ventas", "vendedor_id", "Vendedores", "vendedor_id"),
    ("Pedidos", "cliente_id", "Clientes", "cliente_id"),
    ("Pedidos", "fecha", "Calendario", "Fecha"),
]


def q(nombre: str) -> str:
    """Nombre TMDL: entre comillas simples si no es un identificador simple."""
    return nombre if nombre.replace("_", "a").isalnum() and nombre.isascii() else "'" + nombre.replace("'", "''") + "'"


def guid(semilla: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{NOMBRE}/{semilla}"))


def tabla_tmdl(nombre: str, csv: str, columnas: list, medidas: list) -> str:
    l = [f"table {q(nombre)}", f"\tlineageTag: {guid('t/' + nombre)}"]
    if nombre == "Calendario":
        l.append("\tdataCategory: Time")
    l.append("")
    for m, expr, fmt, carpeta in medidas:
        l += [f"\tmeasure {q(m)} = {expr}", f"\t\tformatString: {fmt}", f"\t\tdisplayFolder: {carpeta}",
              f"\t\tlineageTag: {guid('m/' + m)}", ""]
    for vis, src, tipo, op in columnas:
        dt = TIPOS[tipo][0]
        l.append(f"\tcolumn {q(vis)}")
        l.append(f"\t\tdataType: {dt}")
        if op.get("formato"):
            l.append(f"\t\tformatString: {op['formato']}")
        elif tipo == "fecha":
            l.append("\t\tformatString: dd/mm/yyyy")
        elif tipo == "int":
            l.append("\t\tformatString: 0")
        if op.get("clave"):
            l.append("\t\tisKey")
        if op.get("oculta"):
            l.append("\t\tisHidden")
        l.append(f"\t\tlineageTag: {guid('c/' + nombre + '/' + vis)}")
        resumen = op.get("resumen") or ("sum" if tipo in ("num",) else "none")
        l.append(f"\t\tsummarizeBy: {resumen}")
        l.append(f"\t\tsourceColumn: {vis}")
        if op.get("ordenar"):
            l.append(f"\t\tsortByColumn: {q(op['ordenar'])}")
        l.append("")
    tipos_m = ", ".join(f'{{"{src}", {TIPOS[t][1]}}}' for _, src, t, _ in columnas)
    renombres = ", ".join(f'{{"{src}", "{vis}"}}' for vis, src, _, _ in columnas if vis != src)
    pasos = [
        f'Origen = Csv.Document(File.Contents(CarpetaDatos & "{csv}"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),',
        "Encabezados = Table.PromoteHeaders(Origen, [PromoteAllScalars = true]),",
        f'Tipos = Table.TransformColumnTypes(Encabezados, {{{tipos_m}}}, "en-US"),',
        f"Nombres = Table.RenameColumns(Tipos, {{{renombres}}})" if renombres else "Nombres = Tipos",
    ]
    l += [f"\tpartition {q(nombre)} = m", "\t\tmode: import", "\t\tsource =", "\t\t\t\tlet"]
    l += [f"\t\t\t\t    {p}" for p in pasos]
    l += ["\t\t\t\tin", "\t\t\t\t    Nombres", ""]
    l += ["\tannotation PBI_ResultType = Table", ""]
    return "\n".join(l)


def escribir(ruta: Path, texto: str):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(texto, encoding="utf-8", newline="\n")


def escribir_json(ruta: Path, datos):
    escribir(ruta, json.dumps(datos, ensure_ascii=False, indent=2))


def modelo():
    if MODELO.exists():
        for p in [MODELO / "definition", MODELO / "definition.pbism", MODELO / ".platform"]:
            shutil.rmtree(p) if p.is_dir() else p.unlink(missing_ok=True)
    d = MODELO / "definition"
    escribir_json(MODELO / "definition.pbism", {"$schema": f"{ESQ}/item/semanticModel/definitionProperties/1.0.0/schema.json",
                                                "version": "4.2", "settings": {}})
    escribir_json(MODELO / ".platform", {
        "$schema": f"{ESQ}/gitIntegration/platformProperties/2.0.0/schema.json",
        "metadata": {"type": "SemanticModel", "displayName": NOMBRE},
        "config": {"version": "2.0", "logicalId": guid("modelo")}})
    escribir(d / "database.tmdl", "database\n\tcompatibilityLevel: 1600\n")
    refs = "\n".join(f"ref table {q(t)}" for t in TABLAS)
    escribir(d / "model.tmdl", "\n".join([
        "model Model", "\tculture: es-PE", "\tdefaultPowerBIDataSourceVersion: powerBI_V3", "\tsourceQueryCulture: es-PE",
        "\tdataAccessOptions", "\t\tlegacyRedirects", "\t\treturnErrorValuesAsNull", "",
        "annotation PBI_QueryOrder = " + json.dumps(["CarpetaDatos", *TABLAS]), "",
        refs, ""]))
    carpeta = (sys.argv[sys.argv.index("--carpeta") + 1] if "--carpeta" in sys.argv else str(DATOS)).rstrip("\\") + "\\"
    escribir(d / "expressions.tmdl", "\n".join([
        f'expression CarpetaDatos = "{carpeta}" meta [IsParameterQuery = true, Type = "Text", IsParameterQueryRequired = true]',
        f"\tlineageTag: {guid('p/CarpetaDatos')}", "", "\tannotation PBI_ResultType = Text", ""]))
    rel = []
    for a, ca, b, cb in RELACIONES:
        rel += [f"relationship {guid('r/' + a + ca)}", f"\tfromColumn: {q(a)}.{q(ca)}", f"\ttoColumn: {q(b)}.{q(cb)}", ""]
    escribir(d / "relationships.tmdl", "\n".join(rel))
    for t, (csv, cols) in TABLAS.items():
        escribir(d / "tables" / f"{t}.tmdl", tabla_tmdl(t, csv, cols, MEDIDAS.get(t, [])))


# ------------------------------------------------------------------ informe

def col(e, p):
    return {"Column": {"Expression": {"SourceRef": {"Entity": e}}, "Property": p}}


def med(e, p):
    return {"Measure": {"Expression": {"SourceRef": {"Entity": e}}, "Property": p}}


def proy(campo, activa=False):
    k = "Column" if "Column" in campo else "Measure"
    e, p = campo[k]["Expression"]["SourceRef"]["Entity"], campo[k]["Property"]
    r = {"field": campo, "queryRef": f"{e}.{p}", "nativeQueryRef": p}
    if activa:
        r["active"] = True
    return r


def lit(v):
    if isinstance(v, bool):
        return {"expr": {"Literal": {"Value": "true" if v else "false"}}}
    if isinstance(v, (int, float)):
        return {"expr": {"Literal": {"Value": f"{v}D"}}}
    return {"expr": {"Literal": {"Value": "'" + str(v).replace("'", "''") + "'"}}}


def M(p):
    """Medida por nombre, buscando su tabla."""
    for t, ms in MEDIDAS.items():
        if any(m[0] == p for m in ms):
            return med(t, p)
    raise KeyError(p)


def visual(nombre, tipo, pos, estado=None, titulo=None, objetos=None, orden=None, extra_vco=None):
    x, y, w, h = pos
    v = {"visualType": tipo}
    if estado:
        v["query"] = {"queryState": estado}
        if orden:
            v["query"]["sortDefinition"] = {"sort": [{"field": orden[0], "direction": orden[1]}], "isDefaultSort": True}
    if objetos:
        v["objects"] = objetos
    vco = {}
    if titulo:
        vco["title"] = [{"properties": {"show": lit(True), "text": lit(titulo)}}]
        vco["subTitle"] = [{"properties": {"show": lit(False)}}]
    if extra_vco:
        vco.update(extra_vco)
    if vco:
        v["visualContainerObjects"] = vco
    return {"$schema": f"{ESQ}/item/report/definition/visualContainer/2.13.0/schema.json", "name": nombre,
            "position": {"x": x, "y": y, "z": 1000, "height": h, "width": w, "tabOrder": 1000}, "visual": v}


def texto(nombre, pos, partes):
    parrafos = [{"textRuns": [{"value": t, "textStyle": estilo}]} for t, estilo in partes]
    return visual(nombre, "textbox", pos, objetos={"general": [{"properties": {"paragraphs": parrafos}}]},
                  extra_vco={"background": [{"properties": {"show": lit(False)}}],
                             "border": [{"properties": {"show": lit(False)}}],
                             "dropShadow": [{"properties": {"show": lit(False)}}]})


ACENTOS = ["#8CC152", "#2F9E8F", "#E07A80", "#7F86E3", "#E9A15F"]
DECIMALES = {"Ventas": 1, "Ticket promedio": 2, "Días de entrega": 1, "Nota promedio": 2}


def color(c):
    return {"solid": {"color": {"expr": {"Literal": {"Value": f"'{c}'"}}}}}


def tarjetas(nombre, pos, medidas):
    valores, acentos = [], []
    for i, m in enumerate(medidas):
        ref = proy(M(m))["queryRef"]
        millones = m == "Ventas"
        dec = DECIMALES.get(m, 1 if m.endswith("%") or m.startswith("Crecimiento") else 0)
        valores.append({"properties": {"labelDisplayUnits": {"expr": {"Literal": {"Value": "1000000D" if millones else "1D"}}},
                                       "labelPrecision": {"expr": {"Literal": {"Value": f"{dec}L"}}},
                                       "fontSize": lit(22)},
                        "selector": {"metadata": ref}})
        acentos.append({"properties": {"show": lit(True), "position": lit("Top"), "width": lit(7), "color": color(ACENTOS[i % 5])},
                        "selector": {"metadata": ref}})
    return visual(nombre, "cardVisual", pos, {"Data": {"projections": [proy(M(m)) for m in medidas]}},
                  objetos={"value": valores, "accentBar": acentos})


def segmentador(nombre, pos, campo, titulo):
    return visual(nombre, "slicer", pos, {"Values": {"projections": [proy(campo, True)]}},
                  objetos={"data": [{"properties": {"mode": lit("Dropdown")}}],
                           "header": [{"properties": {"show": lit(True), "text": lit(titulo)}}]})


def botones(nombre, pos, campo):
    return visual(nombre, "advancedSlicerVisual", pos, {"Values": {"projections": [proy(campo)]}},
                  objetos={"layout": [{"properties": {"orientation": lit(2), "maxTiles": {"expr": {"Literal": {"Value": "3L"}}},
                                                      "autoGrid": lit(False)}}],
                           "selection": [{"properties": {"selectAllCheckboxEnabled": lit(False)}}]},
                  extra_vco={"title": [{"properties": {"show": lit(False)}}]})


def categorias(nombre, tipo, pos, cat, valores, titulo, serie=None, orden=None, etiquetas=False):
    est = {"Category": {"projections": [proy(cat, True)]}, "Y": {"projections": [proy(v) for v in valores]}}
    if serie:
        est["Series"] = {"projections": [proy(serie)]}
    obj = {"labels": [{"properties": {"show": lit(True)}}]} if etiquetas else None
    if tipo == "donutChart":
        obj = {"labels": [{"properties": {"show": lit(False)}}],
               "value": [{"properties": {"fontSize": lit(13), "labelPrecision": {"expr": {"Literal": {"Value": "1L"}}}}}],
               "legend": [{"properties": {"show": lit(True), "position": lit("Right")}}]}
    if tipo == "barChart":
        obj = {"valueAxis": [{"properties": {"show": lit(False)}}], "labels": [{"properties": {"show": lit(True)}}]}
    return visual(nombre, tipo, pos, est, titulo, obj, orden)


def tabla(nombre, pos, campos, titulo, orden=None):
    return visual(nombre, "tableEx", pos, {"Values": {"projections": [proy(c) for c in campos]}}, titulo,
                  {"total": [{"properties": {"totals": lit(False)}}]}, orden)


CAL_ANIO = col("Calendario", "Año")
CAL_MES = col("Calendario", "Mes")
CAL_AM = col("Calendario", "Año-mes")
REGION = col("Clientes", "Región")
ESTADO = col("Clientes", "Estado")
GRUPO = col("Productos", "Grupo")
CATEG = col("Productos", "Categoría")


def encabezado(pagina, titulo, sub):
    return [
        texto(f"{pagina}_titulo", (16, 8, 700, 70), [
            (titulo, {"fontSize": "18pt", "fontWeight": "bold", "color": "#10302F"}),
            (sub, {"fontSize": "9pt", "color": "#8CA2A1"})]),
        botones(f"{pagina}_f_anio", (850, 16, 220, 58), CAL_ANIO),
        segmentador(f"{pagina}_f_region", (1086, 10, 170, 66), REGION, "Región"),
    ]


SUB = "Olist · ventas online en Brasil · ene 2017 a ago 2018"
PAGINAS = [
    ("resumen", "Resumen", encabezado("resumen", "Dashboard comercial", SUB) + [
        tarjetas("resumen_kpis", (24, 84, 1232, 118), ["Ventas", "Pedidos", "Ticket promedio", "Clientes", "Crecimiento 2018 (ene-ago)"]),
        categorias("resumen_mes", "lineChart", (24, 216, 580, 260), CAL_MES, [M("Ventas")], "Ventas por mes", serie=CAL_ANIO),
        categorias("resumen_grupo", "donutChart", (620, 216, 360, 260), GRUPO, [M("Ventas")], "Ventas por grupo",
                   orden=(M("Ventas"), "Descending")),
        categorias("resumen_categorias", "barChart", (996, 216, 260, 488), CATEG, [M("Ventas")], "Categorías",
                   orden=(M("Ventas"), "Descending")),
        categorias("resumen_region", "barChart", (24, 490, 470, 214), REGION, [M("Ventas")], "Ventas por región",
                   orden=(M("Ventas"), "Descending"), etiquetas=True),
        tarjetas("resumen_servicio", (510, 490, 470, 214), ["Entregas a tiempo %", "Nota promedio"]),
    ]),
    ("clientes", "Clientes", encabezado("clientes", "Clientes", SUB) + [
        tarjetas("clientes_kpis", (24, 84, 1232, 118), ["Clientes", "Clientes con recompra %", "Pedidos de recompra", "Ticket promedio"]),
        categorias("clientes_mes", "columnChart", (24, 216, 760, 236), CAL_AM,
                   [M("Pedidos de clientes nuevos"), M("Pedidos de recompra")], "Pedidos por mes: clientes nuevos y recompra"),
        categorias("clientes_estado", "barChart", (800, 216, 456, 488), ESTADO, [M("Ventas")], "Ventas por estado",
                   orden=(M("Ventas"), "Descending")),
        tabla("clientes_region", (24, 466, 760, 238), [REGION, M("Clientes"), M("Pedidos"), M("Ticket promedio"),
                                                       M("Flete sobre ventas %"), M("Días de entrega")],
              "Por región", orden=(M("Clientes"), "Descending")),
    ]),
    ("entregas", "Entregas y satisfacción", encabezado("entregas", "Entregas y satisfacción", SUB) + [
        tarjetas("entregas_kpis", (24, 84, 1232, 118), ["Días de entrega", "Entregas a tiempo %", "Nota promedio", "Notas 1 y 2 %",
                                                         "Pedidos cancelados %"]),
        categorias("entregas_nota", "clusteredColumnChart", (24, 216, 400, 260), col("Pedidos", "Entrega"), [M("Nota promedio")],
                   "Nota promedio según la entrega", etiquetas=True),
        categorias("entregas_mes", "lineChart", (440, 216, 816, 260), CAL_AM, [M("Entregas a tiempo %")], "Entregas a tiempo por mes"),
        categorias("entregas_estado", "barChart", (24, 490, 610, 214), ESTADO, [M("Días de entrega")], "Días de entrega por estado",
                   orden=(M("Días de entrega"), "Descending")),
        categorias("entregas_pago", "donutChart", (650, 490, 606, 214), col("Pedidos", "Medio de pago"), [M("Pedidos")],
                   "Pedidos por medio de pago", orden=(M("Pedidos"), "Descending")),
    ]),
]

TEMA = {
    "name": "Comercial 360",
    "dataColors": ["#2F9E8F", "#8CC152", "#E07A80", "#7F86E3", "#E9A15F", "#A9DDD4", "#C9CBF6", "#F6C6C8", "#D5DCDC", "#0F3B3A"],
    "background": "#FFFFFF", "foreground": "#10302F", "tableAccent": "#2F9E8F",
    "good": "#2F9E8F", "neutral": "#D5DCDC", "bad": "#E07A80",
    "textClasses": {
        "callout": {"fontSize": 26, "fontFace": "Segoe UI Semibold", "color": "#10302F"},
        "title": {"fontSize": 12, "fontFace": "Segoe UI Semibold", "color": "#10302F"},
        "header": {"fontSize": 12, "fontFace": "Segoe UI Semibold", "color": "#10302F"},
        "label": {"fontSize": 10, "fontFace": "Segoe UI", "color": "#4F6968"},
    },
    "visualStyles": {
        "page": {"*": {
            "background": [{"color": {"solid": {"color": "#EAF3F2"}}, "transparency": 0}],
            "outspace": [{"color": {"solid": {"color": "#E2F0EF"}}, "transparency": 0}],
        }},
        "*": {"*": {
            "background": [{"show": True, "color": {"solid": {"color": "#FFFFFF"}}, "transparency": 0}],
            "border": [{"show": True, "color": {"solid": {"color": "#E3ECEB"}}, "radius": 20}],
            "dropShadow": [{"show": True, "color": {"solid": {"color": "#0F3B3A"}}, "transparency": 84, "position": "Outer",
                            "preset": "Custom", "shadowSpread": 0, "shadowBlur": 18, "angle": 90, "shadowDistance": 6}],
            "padding": [{"top": 10, "bottom": 10, "left": 12, "right": 12}],
            "title": [{"fontSize": 12, "fontColor": {"solid": {"color": "#10302F"}}}],
            "visualHeader": [{"show": False}],
        }},
    },
}


def informe():
    if INFORME.exists():
        shutil.rmtree(INFORME)
    d = INFORME / "definition"
    escribir_json(INFORME / "definition.pbir", {
        "$schema": f"{ESQ}/item/report/definitionProperties/2.0.0/schema.json", "version": "4.0",
        "datasetReference": {"byPath": {"path": f"../{NOMBRE}.SemanticModel"}}})
    escribir_json(INFORME / ".platform", {
        "$schema": f"{ESQ}/gitIntegration/platformProperties/2.0.0/schema.json",
        "metadata": {"type": "Report", "displayName": NOMBRE},
        "config": {"version": "2.0", "logicalId": guid("informe")}})
    escribir_json(INFORME / "StaticResources" / "RegisteredResources" / "Comercial360.json", TEMA)
    escribir_json(d / "version.json", {"$schema": f"{ESQ}/item/report/definition/versionMetadata/1.0.0/schema.json", "version": "2.0.0"})
    escribir_json(d / "report.json", {
        "$schema": f"{ESQ}/item/report/definition/report/3.3.0/schema.json",
        "themeCollection": {
            "baseTheme": {"name": "Fluent2-CY26SU08", "reportVersionAtImport": {"visual": "2.12.0", "report": "3.4.0", "page": "2.3.1"},
                          "type": "SharedResources"},
            "customTheme": {"name": "Comercial360.json", "reportVersionAtImport": {"visual": "2.12.0", "report": "3.4.0", "page": "2.3.1"},
                            "type": "RegisteredResources"}},
        "resourcePackages": [
            {"name": "SharedResources", "type": "SharedResources",
             "items": [{"name": "Fluent2-CY26SU08", "path": "BaseThemes/Fluent2-CY26SU08.json", "type": "BaseTheme"}]},
            {"name": "RegisteredResources", "type": "RegisteredResources",
             "items": [{"name": "Comercial360.json", "path": "Comercial360.json", "type": "CustomTheme"}]}],
        "settings": {"useStylableVisualContainerHeader": True, "defaultFilterActionIsDataFilter": True, "useEnhancedTooltips": True},
    })
    escribir_json(d / "pages" / "pages.json", {
        "$schema": f"{ESQ}/item/report/definition/pagesMetadata/1.1.0/schema.json",
        "pageOrder": [p[0] for p in PAGINAS], "activePageName": PAGINAS[0][0]})
    for nombre, titulo, visuales in PAGINAS:
        escribir_json(d / "pages" / nombre / "page.json", {
            "$schema": f"{ESQ}/item/report/definition/page/2.1.0/schema.json", "name": nombre, "displayName": titulo,
            "displayOption": "FitToPage", "height": 720, "width": 1280})
        for i, v in enumerate(visuales):
            v["position"]["z"] = 1000 + i * 100
            v["position"]["tabOrder"] = i * 100
            escribir_json(d / "pages" / nombre / "visuals" / v["name"] / "visual.json", v)


def revisar():
    for t, (_, cols) in TABLAS.items():
        nombres = {c[0].lower() for c in cols}
        for m in MEDIDAS.get(t, []):
            assert m[0].lower() not in nombres, f"La medida {m[0]} choca con una columna de {t}"


def main():
    revisar()
    modelo()
    informe()
    escribir_json(AQUI / f"{NOMBRE}.pbip", {
        "$schema": f"{ESQ}/pbip/pbipProperties/1.0.0/schema.json", "version": "1.0",
        "artifacts": [{"report": {"path": f"{NOMBRE}.Report"}}], "settings": {"enableAutoRecovery": True}})
    n = sum(len(p[2]) for p in PAGINAS)
    print(f"PBIP generado: {len(TABLAS)} tablas, {sum(len(m) for m in MEDIDAS.values())} medidas, {len(PAGINAS)} páginas, {n} visuales")


if __name__ == "__main__":
    main()
