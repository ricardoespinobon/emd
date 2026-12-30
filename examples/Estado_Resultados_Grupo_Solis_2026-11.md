---
emd: "0.2"
profile: report
theme: quiet-luxury
title: "Estado de Resultados Mensual — Grupo Solis"
subtitle: "Consolidado operativo por sede · Cifras ficticias demostrativas"
author: "EMD Demo"
date: "2026-12-05"
period: "Noviembre 2026 (MXN netos)"
currency: "MXN"
source: "Dataset demostrativo sintético EMD v0.2"
confidentiality: "Ejemplo público"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-dataset
id: pnl_sedes
label: "Estado de Resultados por Sede (MXN)"
columns:
  - { key: concepto, label: "Concepto", type: text }
  - { key: roble, label: "Hacienda Roble", type: currency }
  - { key: mirador, label: "Villa Mirador", type: currency }
  - { key: alameda, label: "Jardín Alameda", type: currency }
  - { key: horizonte, label: "Hotel Horizonte", type: currency }
  - { key: brisa, label: "Casa Brisa", type: currency }
  - { key: corp, label: "Corporativo", type: currency }
  - { key: total, label: "Consolidado", type: currency, formula: "roble + mirador + alameda + horizonte + brisa + corp" }
rows:
  - { _id: ing_ev, concepto: "Ingresos por eventos", roble: 1850000, mirador: 1420000, alameda: 980000, horizonte: 1120000, brisa: 760000, corp: 0 }
  - { _id: ing_ho, concepto: "Ingresos por hospedaje", roble: 0, mirador: 310000, alameda: 0, horizonte: 640000, brisa: 290000, corp: 0 }
  - { _id: ing_ab, concepto: "Alimentos, bebidas y extras", roble: 420000, mirador: 280000, alameda: 195000, horizonte: 245000, brisa: 165000, corp: 0 }
  - { _id: tot_ing, _kind: subtotal, concepto: "Total Ingresos", _rowFormula: "SUM(ing_ev, ing_ho, ing_ab)" }
  - { _id: gas_op, concepto: "Costo directo de operación", roble: 910000, mirador: 790000, alameda: 495000, horizonte: 840000, brisa: 520000, corp: 0 }
  - { _id: gas_nom, concepto: "Nómina y prestaciones", roble: 380000, mirador: 365000, alameda: 245000, horizonte: 510000, brisa: 285000, corp: 295000 }
  - { _id: gas_fij, concepto: "Renta, mantenimiento y servicios", roble: 215000, mirador: 240000, alameda: 180000, horizonte: 390000, brisa: 195000, corp: 125000 }
  - { _id: gas_mkt, concepto: "Comercial, marketing y comisiones", roble: 110000, mirador: 95000, alameda: 72000, horizonte: 115000, brisa: 68000, corp: 85000 }
  - { _id: tot_gas, _kind: subtotal, concepto: "Total Gastos", _rowFormula: "SUM(gas_op, gas_nom, gas_fij, gas_mkt)" }
  - { _id: util, _kind: total, concepto: "Utilidad Operativa", _rowFormula: "tot_ing - tot_gas" }
  - { _id: mgn, _kind: metric, _format: percent, concepto: "Margen Operativo", _rowFormula: "IF(tot_ing == 0, 0, util / tot_ing)" }
```

```emd-dataset
id: resumen_sedes
label: "Resumen Ejecutivo por Sede"
columns:
  - { key: sede, label: "Sede", type: text }
  - { key: ingresos, label: "Ingresos", type: currency }
  - { key: gastos, label: "Gastos", type: currency }
  - { key: utilidad, label: "Utilidad", type: currency, formula: "ingresos - gastos" }
  - { key: margen, label: "Margen", type: percent, formula: "IF(ingresos == 0, 0, utilidad / ingresos)" }
rows:
  - { _id: s1, sede: "Hacienda Roble", ingresos: 2270000, gastos: 1615000 }
  - { _id: s2, sede: "Villa Mirador", ingresos: 2010000, gastos: 1490000 }
  - { _id: s3, sede: "Jardín Alameda", ingresos: 1175000, gastos: 992000 }
  - { _id: s4, sede: "Hotel Horizonte", ingresos: 2005000, gastos: 1855000 }
  - { _id: s5, sede: "Casa Brisa", ingresos: 1215000, gastos: 1068000 }
  - { _id: s6, sede: "Corporativo", ingresos: 0, gastos: 505000 }
  - { _id: tot, _kind: total, sede: "Consolidado", _rowFormula: "SUM(s1, s2, s3, s4, s5, s6)" }
```

## Resumen ejecutivo

Noviembre cerró con ingresos consolidados sólidos impulsados por temporada alta de eventos en **Hacienda Roble** y **Villa Mirador**. Todas las cifras, totales y márgenes de este archivo se calculan automáticamente a partir de `emd-dataset` sin aritmética manual.

```emd-kpi
items:
  - label: "Ingresos Consolidados"
    dataset: pnl_sedes
    row: tot_ing
    column: total
    format: currency
    note: "5 sedes operativas · sin IVA"
    badge: { value: "Conciliado", sentiment: positive }
  - label: "Gastos Consolidados"
    dataset: pnl_sedes
    row: tot_gas
    column: total
    format: currency
    note: "Incluye gasto corporativo"
  - label: "Utilidad Operativa"
    dataset: pnl_sedes
    row: util
    column: total
    format: currency
    delta: { value: "+6.8% vs mes previo", sentiment: positive }
  - label: "Margen Operativo"
    dataset: pnl_sedes
    row: mgn
    column: total
    format: percent
    note: "Sobre ingresos netos"
```

```emd-callout
type: insight
title: "Concentración de margen"
body: "**Hacienda Roble** y **Villa Mirador** aportan en conjunto más de **1.17 millones** de utilidad operativa. En contraste, **Hotel Horizonte** mantiene un margen estrecho (7.48%) por estructura fija y nómina hotelera fuera de días de evento."
```

## Desempeño visual por sede

```emd-chart
dataset: resumen_sedes
type: bar
title: "Ingresos, Gastos y Utilidad por Sede"
subtitle: "Noviembre 2026 · MXN netos"
unit: currency
x: sede
series:
  - { key: ingresos, label: "Ingresos" }
  - { key: gastos, label: "Gastos" }
  - { key: utilidad, label: "Utilidad" }
excludeKinds: [total]
referenceLine: { value: 0, label: "Equilibrio" }
legend: top
height: md
source: "Dataset demostrativo Grupo Solis"
```

```emd-chart
dataset: resumen_sedes
type: horizontal_bar
title: "Contribución a la Utilidad Operativa"
subtitle: "Ordenado por sede · MXN netos"
unit: currency
x: sede
series:
  - { key: utilidad, label: "Utilidad operativa" }
excludeKinds: [total]
legend: none
height: sm
source: "Dataset demostrativo Grupo Solis"
```

## Estado de Resultados detallado

La tabla siguiente utiliza `orientation: landscape` para rotar automáticamente a página horizontal al imprimir en PDF sin partir columnas ni encimar cifras.

```emd-table
dataset: pnl_sedes
title: "Estado de Resultados Consolidado por Sede — Noviembre 2026"
caption: "Cifras ficticias netas sin IVA. Gastos expresados en magnitud positiva; negativos resaltados en rojo."
source: "Dataset demostrativo Grupo Solis"
orientation: landscape
searchable: true
sortable: false
highlightNegative: true
```

```emd-callout
type: risk
title: "Foco de atención para el próximo trimestre"
body: "Revisar el modelo operativo de **Hotel Horizonte**: abrir el archivo `Modelo_Palancas_Hotel_Horizonte_2027.md` para simular escenarios de ocupación, precio promedio y ahorro en estructura fija."
```
