"""Exporta los agregados que usa la versión web del dashboard.

Lee el modelo en estrella (data/modelo/*.csv) y precalcula cada combinación
de filtros (año × región) con las mismas definiciones que las medidas DAX
del modelo de Power BI. Resultado: web/public/datos.json.
"""
import json
from pathlib import Path

import duckdb

RAIZ = Path(__file__).resolve().parent.parent
MODELO = RAIZ / "data" / "modelo"
SALIDA = RAIZ / "web" / "public" / "datos.json"

ANIOS = [None, 2017, 2018]
REGIONES = [None, "Sudeste", "Sur", "Nordeste", "Centro-Oeste", "Norte"]


def conectar():
    c = duckdb.connect()
    for t in ["pedidos", "ventas", "productos", "clientes", "calendario"]:
        c.execute(f"create view {t} as select * from read_csv_auto('{(MODELO / (t + '.csv')).as_posix()}')")
    # Pedidos con su región y calendario; ventas con su pedido, producto y cliente
    c.execute("""
        create table p as
        select p.*, k.region, k.estado, cal.anio, cal.mes_num, cal.anio_mes
        from pedidos p join clientes k using (cliente_id) join calendario cal on cal.fecha = p.fecha
    """)
    c.execute("""
        create table v as
        select v.precio, v.flete, pr.categoria, pr.grupo, p.region, p.estado, p.anio, p.mes_num, p.anio_mes
        from ventas v join p using (pedido_id) join productos pr using (producto_id)
    """)
    return c


def filtro(anio, region, alias=""):
    a = f"{alias}." if alias else ""
    cond = ["true"]
    if anio:
        cond.append(f"{a}anio = {anio}")
    if region:
        cond.append(f"{a}region = '{region}'")
    return " and ".join(cond)


def filas(c, q):
    cur = c.execute(q)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def r(x, n=2):
    return None if x is None else round(float(x), n)


def vista(c, anio, region):
    f, fr = filtro(anio, region), filtro(None, region)
    k = filas(c, f"""
        with pv as (select * from p where {f}),
             cv as (select cliente_id, count(*) n from pv where valido group by 1)
        select
          (select sum(precio) from v where {f}) ventas,
          (select sum(flete) from v where {f}) flete,
          count(*) filter (where valido) pedidos,
          count(distinct cliente_id) filter (where valido) clientes,
          count(*) filter (where valido and compra_n = 1) pedidos_nuevos,
          count(*) filter (where valido and compra_n > 1) pedidos_recompra,
          (select count(*) filter (where n > 1) / count(*) from cv) recompra,
          avg(dias_entrega) filter (where entregado) dias,
          count(*) filter (where a_tiempo) / count(*) filter (where entregado) a_tiempo,
          avg(nota) nota,
          count(*) filter (where nota in (1, 2)) / count(nota) notas_bajas,
          count(*) filter (where not valido) / count(*) cancelados
        from pv
    """)[0]
    crec = c.execute(f"""
        select sum(precio) filter (where anio = 2018) / sum(precio) filter (where anio = 2017 and mes_num <= 8) - 1
        from v where {fr}
    """).fetchone()[0]
    kpis = {
        "ventas": r(k["ventas"]), "flete": r(k["flete"]), "pedidos": k["pedidos"], "clientes": k["clientes"],
        "ticket": r(k["ventas"] / k["pedidos"]), "pedidos_nuevos": k["pedidos_nuevos"],
        "pedidos_recompra": k["pedidos_recompra"], "recompra": r(k["recompra"], 4),
        "crecimiento": r(crec, 4), "dias": r(k["dias"], 2), "a_tiempo": r(k["a_tiempo"], 4),
        "nota": r(k["nota"], 3), "notas_bajas": r(k["notas_bajas"], 4), "cancelados": r(k["cancelados"], 4),
        "flete_pct": r(k["flete"] / k["ventas"], 4),
    }

    meses = filas(c, f"""
        select anio_mes mes, sum(precio) ventas from v where {f} group by 1 order by 1
    """)
    pmes = {m["mes"]: m for m in filas(c, f"""
        select anio_mes mes,
               count(*) filter (where valido and compra_n = 1) nuevos,
               count(*) filter (where valido and compra_n > 1) recompra,
               count(*) filter (where a_tiempo) / nullif(count(*) filter (where entregado), 0) a_tiempo,
               count(*) filter (where valido) pedidos,
               count(distinct cliente_id) filter (where valido) clientes,
               avg(dias_entrega) filter (where entregado) dias,
               avg(nota) nota,
               count(*) filter (where nota in (1, 2)) / nullif(count(nota), 0) notas_bajas,
               count(*) filter (where not valido) / count(*) cancelados
        from p where {f} group by 1
    """)}
    mensual = [{"mes": m["mes"], "ventas": r(m["ventas"], 0), "nuevos": pmes[m["mes"]]["nuevos"],
                "recompra": pmes[m["mes"]]["recompra"], "a_tiempo": r(pmes[m["mes"]]["a_tiempo"], 4),
                "pedidos": pmes[m["mes"]]["pedidos"], "clientes": pmes[m["mes"]]["clientes"],
                "ticket": r(m["ventas"] / pmes[m["mes"]]["pedidos"]), "dias": r(pmes[m["mes"]]["dias"], 1),
                "nota": r(pmes[m["mes"]]["nota"], 2), "notas_bajas": r(pmes[m["mes"]]["notas_bajas"], 4),
                "cancelados": r(pmes[m["mes"]]["cancelados"], 4)} for m in meses]

    grupos = []
    for g in filas(c, f"select grupo, sum(precio) ventas from v where {f} group by 1 order by 2 desc"):
        cats = filas(c, f"""
            select categoria, sum(precio) ventas, count(*) items from v
            where {f} and grupo = '{g['grupo']}' group by 1 order by 2 desc limit 6
        """)
        grupos.append({"grupo": g["grupo"], "ventas": r(g["ventas"], 0),
                       "categorias": [{"categoria": x["categoria"], "ventas": r(x["ventas"], 0), "items": x["items"]} for x in cats]})

    regiones = filas(c, f"""
        with pv as (select region, count(*) filter (where valido) pedidos,
                           count(distinct cliente_id) filter (where valido) clientes,
                           avg(dias_entrega) filter (where entregado) dias,
                           count(*) filter (where a_tiempo) / count(*) filter (where entregado) a_tiempo
                    from p where {f} group by 1),
             vv as (select region, sum(precio) ventas, sum(flete) flete from v where {f} group by 1)
        select region, ventas, flete / ventas flete_pct, pedidos, clientes, ventas / pedidos ticket, dias, a_tiempo
        from pv join vv using (region) order by ventas desc
    """)
    regiones = [{"region": x["region"], "ventas": r(x["ventas"], 0), "pedidos": x["pedidos"], "clientes": x["clientes"],
                 "ticket": r(x["ticket"]), "flete_pct": r(x["flete_pct"], 4), "dias": r(x["dias"], 1),
                 "a_tiempo": r(x["a_tiempo"], 4)} for x in regiones]

    estados = filas(c, f"""
        with pv as (select estado, avg(dias_entrega) filter (where entregado) dias from p where {f} group by 1),
             vv as (select estado, sum(precio) ventas from v where {f} group by 1)
        select estado, ventas, dias from pv join vv using (estado) order by ventas desc
    """)
    estados = [{"estado": x["estado"], "ventas": r(x["ventas"], 0), "dias": r(x["dias"], 1)} for x in estados]

    entrega = [{"entrega": x["entrega"], "nota": r(x["nota"], 2), "pedidos": x["n"]} for x in filas(c, f"""
        select entrega, avg(nota) nota, count(*) n from p where {f} and entrega is not null
        group by 1 order by case entrega when 'A tiempo' then 1 when 'Con retraso' then 2 else 3 end
    """)]
    pago = [{"medio": x["medio_pago"], "pedidos": x["n"]} for x in filas(c, f"""
        select medio_pago, count(*) filter (where valido) n from p
        where {f} and medio_pago is not null group by 1 having n > 0 order by 2 desc
    """)]
    notas = [{"nota": x["nota"], "pedidos": x["n"]} for x in filas(c, f"""
        select nota, count(*) n from p where {f} and nota is not null group by 1 order by 1
    """)]

    return {"kpis": kpis, "mensual": mensual, "grupos": grupos, "regiones": regiones,
            "estados": estados, "entrega": entrega, "pago": pago, "notas": notas}


def main():
    c = conectar()
    vistas = {}
    for a in ANIOS:
        for g in REGIONES:
            vistas[f"{a or 'todo'}|{g or 'todas'}"] = vista(c, a, g)

    # Control: deben coincidir con las medidas validadas en Power BI
    t = vistas["todo|todas"]["kpis"]
    assert round(t["ventas"]) == 13_449_530, t["ventas"]
    assert t["pedidos"] == 97_910 and t["clientes"] == 94_707
    assert round(t["a_tiempo"], 3) == 0.932 and round(t["nota"], 2) == 4.09
    assert round(t["notas_bajas"], 4) == 0.1463 and round(t["crecimiento"], 3) == 1.383

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps({"periodo": ["2017-01", "2018-08"], "vistas": vistas}, ensure_ascii=False,
                                 separators=(",", ":")), encoding="utf-8")
    print(f"{SALIDA.relative_to(RAIZ)}: {len(vistas)} vistas, {SALIDA.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
