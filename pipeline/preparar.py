"""Prepara el modelo en estrella a partir de los CSV de Olist.

Entrada: data/raw/*.csv (Kaggle: olistbr/brazilian-ecommerce)
Salida:  data/modelo/*.csv, que lee Power BI y también la web.

Uso: python pipeline/preparar.py
"""
import sys
import zipfile
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).parent))
from catalogos import CATEGORIAS, ESTADO_PEDIDO, ESTADOS, MEDIO_PAGO, SIN_CATEGORIA  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
RAW = RAIZ / "data" / "raw"
MODELO = RAIZ / "data" / "modelo"
DESDE, HASTA = "2017-01-01", "2018-09-01"  # 20 meses completos; los bordes del dataset casi no tienen pedidos


def asegurar_raw():
    if (RAW / "olist_orders_dataset.csv").exists():
        return
    zip_ = RAW / "olist.zip"
    if not zip_.exists():
        sys.exit("Falta data/raw/olist.zip. Descárgalo de https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce")
    with zipfile.ZipFile(zip_) as z:
        for n in z.namelist():
            if "geolocation" not in n:
                z.extract(n, RAW)


def main():
    asegurar_raw()
    MODELO.mkdir(parents=True, exist_ok=True)
    c = duckdb.connect()
    c.create_function("titulo", lambda t: t.title() if t else t, ["VARCHAR"], "VARCHAR")
    for t in ["orders", "order_items", "order_payments", "order_reviews", "customers", "products", "sellers"]:
        c.execute(f"create view {t} as select * from read_csv_auto('{(RAW / f'olist_{t}_dataset.csv').as_posix()}', header=true)")
    c.execute("create table cat (original varchar, categoria varchar, grupo varchar)")
    c.executemany("insert into cat values (?,?,?)", [(k, *v) for k, v in CATEGORIAS.items()])
    c.execute("create table uf (uf varchar, estado varchar, region varchar)")
    c.executemany("insert into uf values (?,?,?)", [(k, *v) for k, v in ESTADOS.items()])
    c.execute("create table est (original varchar, estado varchar)")
    c.executemany("insert into est values (?,?)", list(ESTADO_PEDIDO.items()))
    c.execute("create table pago (original varchar, medio varchar)")
    c.executemany("insert into pago values (?,?)", list(MEDIO_PAGO.items()))

    # Pedidos del periodo, con su pago, su reseña más reciente y los tiempos de entrega
    c.execute(f"""
    create table pedidos as
    with pagos as (
        select order_id, sum(payment_value) as monto_pagado, max(payment_installments) as cuotas,
               arg_max(payment_type, payment_value) as tipo
        from order_payments group by 1
    ), resenas as (
        select order_id, arg_max(review_score, review_answer_timestamp) as nota
        from order_reviews group by 1
    ), base as (
        select o.order_id as pedido_id, cu.customer_unique_id as cliente_id,
               cast(o.order_purchase_timestamp as date) as fecha, o.order_purchase_timestamp as momento,
               coalesce(est.estado, o.order_status) as estado_pedido,
               o.order_status not in ('canceled', 'unavailable') as valido,
               o.order_status = 'delivered' and o.order_delivered_customer_date is not null as entregado,
               case when o.order_delivered_customer_date is not null
                    then date_diff('day', o.order_purchase_timestamp, o.order_delivered_customer_date) end as dias_entrega,
               date_diff('day', cast(o.order_purchase_timestamp as date), cast(o.order_estimated_delivery_date as date)) as dias_prometidos,
               case when o.order_delivered_customer_date is not null
                    then cast(o.order_delivered_customer_date as date) <= cast(o.order_estimated_delivery_date as date) end as a_tiempo,
               case when o.order_delivered_customer_date is null then 'Sin entregar'
                    when cast(o.order_delivered_customer_date as date) <= cast(o.order_estimated_delivery_date as date) then 'A tiempo'
                    else 'Con retraso' end as entrega,
               r.nota, coalesce(pago.medio, 'Sin definir') as medio_pago, p.cuotas, round(p.monto_pagado, 2) as monto_pagado
        from orders o
        join customers cu using (customer_id)
        left join est on est.original = o.order_status
        left join pagos p using (order_id)
        left join pago on pago.original = p.tipo
        left join resenas r using (order_id)
        where o.order_purchase_timestamp >= '{DESDE}' and o.order_purchase_timestamp < '{HASTA}'
    )
    select * exclude (momento),
           case when valido then row_number() over (partition by cliente_id, valido order by momento) end as compra_n
    from base
    """)

    c.execute("""
    create table ventas as
    select i.order_id as pedido_id, i.order_item_id as item, p.fecha, i.product_id as producto_id, i.seller_id as vendedor_id,
           p.cliente_id, round(i.price, 2) as precio, round(i.freight_value, 2) as flete
    from order_items i join pedidos p on p.pedido_id = i.order_id
    where p.valido
    """)

    c.execute("""
    create table productos as
    select pr.product_id as producto_id,
           coalesce(cat.categoria, 'Sin categoría') as categoria, coalesce(cat.grupo, 'Otros') as grupo,
           pr.product_weight_g as peso_g, pr.product_photos_qty as fotos
    from products pr left join cat on cat.original = pr.product_category_name
    where pr.product_id in (select producto_id from ventas)
    """)

    c.execute("""
    create table clientes as
    with c1 as (
        select customer_unique_id as cliente_id, arg_max(customer_city, customer_id) as ciudad, arg_max(customer_state, customer_id) as uf
        from customers group by 1
    )
    select c1.cliente_id, titulo(c1.ciudad) as ciudad, c1.uf, uf.estado, uf.region
    from c1 join uf using (uf)
    where c1.cliente_id in (select cliente_id from pedidos)
    """)

    c.execute("""
    create table vendedores as
    select s.seller_id as vendedor_id, titulo(s.seller_city) as ciudad, s.seller_state as uf,
           coalesce(uf.estado, s.seller_state) as estado, coalesce(uf.region, 'Otros') as region
    from sellers s left join uf on uf.uf = s.seller_state
    where s.seller_id in (select vendedor_id from ventas)
    """)
    c.execute("create table estados as select * from uf order by uf")

    # Controles de calidad
    unico = c.execute("select count(*) = count(distinct pedido_id) from pedidos").fetchone()[0]
    assert unico, "Hay pedidos duplicados"
    assert c.execute("select count(*) from ventas where producto_id not in (select producto_id from productos)").fetchone()[0] == 0
    assert c.execute("select count(*) from pedidos where cliente_id not in (select cliente_id from clientes)").fetchone()[0] == 0
    assert c.execute("select count(*) from ventas v anti join vendedores s using (vendedor_id)").fetchone()[0] == 0
    sin_cat = c.execute("select count(*) from productos where categoria = 'Sin categoría'").fetchone()[0]
    dif = c.execute("""
        with i as (select pedido_id, sum(precio + flete) v from ventas group by 1)
        select count(*), sum(case when abs(i.v - p.monto_pagado) > 1 then 1 else 0 end)
        from i join pedidos p using (pedido_id)""").fetchone()

    # Claves enteras en lugar de los hashes de Olist: archivos más livianos y relaciones más rápidas en Power BI
    c.execute("create table k_ped as select pedido_id, row_number() over (order by fecha, pedido_id) as k from pedidos")
    c.execute("create table k_cli as select cliente_id, row_number() over (order by cliente_id) as k from clientes")
    c.execute("create table k_pro as select producto_id, row_number() over (order by producto_id) as k from productos")
    c.execute("create table k_ven as select vendedor_id, row_number() over (order by vendedor_id) as k from vendedores")
    salidas = {
        "pedidos": """select kp.k as pedido_id, kc.k as cliente_id, p.* exclude (pedido_id, cliente_id)
                      from pedidos p join k_ped kp using (pedido_id) join k_cli kc using (cliente_id) order by 1""",
        "ventas": """select kp.k as pedido_id, v.item, v.fecha, kr.k as producto_id, kv.k as vendedor_id, kc.k as cliente_id, v.precio, v.flete
                     from ventas v join k_ped kp using (pedido_id) join k_pro kr using (producto_id)
                     join k_ven kv using (vendedor_id) join k_cli kc using (cliente_id) order by 1, 2""",
        "productos": "select k.k as producto_id, p.* exclude (producto_id) from productos p join k_pro k using (producto_id) order by 1",
        "clientes": "select k.k as cliente_id, c.* exclude (cliente_id) from clientes c join k_cli k using (cliente_id) order by 1",
        "vendedores": "select k.k as vendedor_id, v.* exclude (vendedor_id) from vendedores v join k_ven k using (vendedor_id) order by 1",
        "estados": "select * from estados",
        "calendario": f"""
            select d::date as fecha, year(d) as anio, month(d) as mes_num,
                   ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][month(d)] as mes,
                   strftime(d, '%Y-%m') as anio_mes, 'T' || quarter(d) as trimestre
            from range(date '{DESDE}', date '{HASTA}', interval 1 day) t(d)""",
    }
    for t, q in salidas.items():
        c.execute(f"copy ({q}) to '{(MODELO / f'{t}.csv').as_posix()}' (header, delimiter ',')")

    r = c.execute("""select count(*) filter (where valido), count(*) filter (where not valido),
                            (select round(sum(precio)) from ventas), (select count(*) from ventas),
                            (select count(*) from clientes), (select count(*) from vendedores)
                     from pedidos""").fetchone()
    print(f"Pedidos válidos {r[0]:,} · cancelados o no disponibles {r[1]:,}")
    print(f"Ítems vendidos {r[3]:,} · ventas R$ {r[2]:,.0f} · clientes {r[4]:,} · vendedores {r[5]:,}")
    print(f"Productos sin categoría {sin_cat:,} · pedidos cuyo pago difiere de ítems + flete en más de R$ 1: {dif[1]:,} de {dif[0]:,}")
    print("Modelo en", MODELO)


if __name__ == "__main__":
    main()
