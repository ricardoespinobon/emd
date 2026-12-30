---
emd: "0.2"
profile: report
theme: executive-slate
title: "Modelo de Palancas 2027 — Hotel Horizonte"
subtitle: "Simulación paramétrica interactiva, sensibilidad y presentación 16:9 · Datos ficticios"
author: "EMD Demo"
date: "2026-12-30"
period: "Proyección anual 2027 (MXN netos)"
currency: "MXN"
source: "Modelo demostrativo sintético EMD v0.2"
confidentiality: "Ejemplo público"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-scenario
id: modelo_horizonte
title: "Supuestos y Palancas — Hotel Horizonte 2027"
printMode: base
target:
  dataset: proyeccion_lineas
  row: tot
  column: resultado
  label: "Resultado Operativo Anual"
  format: currency
params:
  - key: p_eventos
    label: "Eventos realizados al año"
    value: 84
    min: 56
    max: 116
    step: 4
    type: number
    unit: "eventos"
    tag: "MEDIDO"
    source: "Calendario histórico 2026"
  - key: p_ticket_ev
    label: "Ingreso promedio por evento"
    value: 215000
    min: 175000
    max: 265000
    step: 5000
    type: currency
    tag: "CALIBRADO"
    source: "Contratos promedio 2026"
  - key: p_razon_hosp
    label: "Razón hospedaje / ingreso de evento"
    value: 0.62
    min: 0.45
    max: 0.78
    step: 0.01
    type: percent
    tag: "MEDIDO"
    source: "Ocupación ligada a eventos"
  - key: p_costo_var
    label: "Costo variable de evento (% ingreso)"
    value: 0.54
    min: 0.46
    max: 0.62
    step: 0.01
    type: percent
    tag: "CALIBRADO"
    source: "Cierre operativo 2026"
  - key: p_ahorro_fijo
    label: "Ahorro anual en operación fuera de evento"
    value: 1050000
    min: 0
    max: 1800000
    step: 50000
    type: currency
    tag: "SUPUESTO"
    source: "Plan de reingeniería 2027"
cases:
  - id: conservador
    label: "Conservador"
    overrides: { p_eventos: 68, p_ticket_ev: 195000, p_costo_var: 0.58, p_ahorro_fijo: 650000 }
  - id: base
    label: "Base (Realista)"
    overrides: {}
  - id: optimista
    label: "Optimista"
    overrides: { p_eventos: 104, p_ticket_ev: 240000, p_razon_hosp: 0.70, p_costo_var: 0.50, p_ahorro_fijo: 1450000 }
```

```emd-dataset
id: proyeccion_lineas
label: "Proyección Anual por Línea Operativa (MXN)"
columns:
  - { key: linea, label: "Línea operativa", type: text }
  - { key: w_ev, label: "Factor Ev.", type: number, decimals: 2, visibility: private }
  - { key: w_ho, label: "Factor Ho.", type: number, decimals: 2, visibility: private }
  - { key: f_base, label: "Fijo Base", type: currency, visibility: private }
  - { key: ingresos, label: "Ingresos", type: currency, formula: "w_ev * p_eventos * p_ticket_ev + w_ho * p_eventos * p_ticket_ev * p_razon_hosp" }
  - { key: gastos, label: "Gastos", type: currency, formula: "w_ev * ingresos * p_costo_var + w_ho * ingresos * 0.22 + IF(f_base > 0, f_base - p_ahorro_fijo, 0)" }
  - { key: resultado, label: "Resultado", type: currency, formula: "ingresos - gastos" }
  - { key: margen, label: "Margen", type: percent, formula: "IF(ingresos == 0, 0, resultado / ingresos)" }
rows:
  - { _id: r_ev, linea: "Eventos y producción", w_ev: 1, w_ho: 0, f_base: 0 }
  - { _id: r_ho, linea: "Hospedaje arrastrado (42 hab.)", w_ev: 0, w_ho: 1, f_base: 0 }
  - { _id: r_fj, linea: "Estructura fija neta de ahorro", w_ev: 0, w_ho: 0, f_base: 9200000 }
  - { _id: tot, _kind: total, linea: "Resultado Operativo Anual", _rowFormula: "SUM(r_ev, r_ho, r_fj)" }
```

```emd-dataset
id: desglose_ahorros
label: "Desglose del Plan de Ahorro (MXN/año)"
columns:
  - { key: partida, label: "Partida", type: text }
  - { key: ahorro_anual, label: "Ahorro estimado", type: currency }
rows:
  - { _id: a1, partida: "Turnos fijos entre semana", ahorro_anual: 480000 }
  - { _id: a2, partida: "Operación restaurante en baja demanda", ahorro_anual: 320000 }
  - { _id: a3, partida: "Energía y climatización por zona", ahorro_anual: 290000 }
  - { _id: a4, partida: "Mantenimiento preventivo programado", ahorro_anual: 210000 }
  - { _id: a5, partida: "Insumos y lavandería bajo demanda", ahorro_anual: 150000 }
  - { _id: a_tot, _kind: total, partida: "Potencial identificado", _rowFormula: "SUM(a1, a2, a3, a4, a5)" }
```

## Tesis del modelo

Este archivo demuestra las capacidades de **EMD v0.2** para modelaje financiero interactivo: mueve cualquier palanca en el panel de supuestos (o selecciona los casos **Conservador**, **Base** y **Optimista**) y observa cómo se recalculan al instante los KPIs, las tablas, las gráficas, las láminas 16:9 y la hoja `Supuestos` al exportar a `.xlsx`.

```emd-kpi
items:
  - label: "Ingresos Proyectados"
    dataset: proyeccion_lineas
    row: tot
    column: ingresos
    format: currency
    note: "Eventos + hospedaje ligado"
  - label: "Gastos Totales"
    dataset: proyeccion_lineas
    row: tot
    column: gastos
    format: currency
    note: "Variables + estructura fija neta"
  - label: "Resultado Operativo Anual"
    dataset: proyeccion_lineas
    row: tot
    column: resultado
    format: currency
    badge: { value: "Objetivo", sentiment: positive }
  - label: "Margen Operativo"
    dataset: proyeccion_lineas
    row: tot
    column: margen
    format: percent
    note: "Recalculado en vivo"
```

## Proyección operativa y gráficas

```emd-table
dataset: proyeccion_lineas
title: "Estado de Resultados Proyectado 2027 por Línea"
caption: "Cifras ficticias netas sin IVA ligadas dinámicamente al bloque emd-scenario."
source: "Modelo demostrativo Hotel Horizonte 2027"
orientation: portrait
searchable: false
sortable: false
highlightNegative: true
columns: [linea, ingresos, gastos, resultado, margen]
```

```emd-chart
dataset: proyeccion_lineas
type: bar
title: "Ingresos, Gastos y Resultado por Línea Operativa"
subtitle: "Escenario activo · MXN netos"
unit: currency
x: linea
series:
  - { key: ingresos, label: "Ingresos" }
  - { key: gastos, label: "Gastos" }
  - { key: resultado, label: "Resultado" }
excludeKinds: [total]
referenceLine: { value: 0, label: "Equilibrio" }
legend: top
height: md
source: "Modelo demostrativo Hotel Horizonte 2027"
```

## Plan de ahorro en operación fuera de evento

```emd-chart
dataset: desglose_ahorros
type: horizontal_bar
title: "Principales Partidas de Ahorro Identificadas"
subtitle: "MXN anuales estimados"
unit: currency
x: partida
series:
  - { key: ahorro_anual, label: "Ahorro anual" }
excludeKinds: [total]
legend: none
height: sm
source: "Plan operativo demostrativo"
```

```emd-callout
type: decision
title: "Prioridad estratégica"
body: "El volumen anual de eventos y el ingreso promedio por evento explican más del **70% de la varianza** del resultado. Asegurar calendario comercial y capturar el hospedaje asociado pesa más que recortes adicionales en tarifa."
```

```emd-slides
aspect: "16:9"
slides:
  - layout: title
    title: "Plan Operativo 2027 — Hotel Horizonte"
    subtitle: "Escenarios paramétricos, palancas de rentabilidad y plan de eficiencia"
    meta: "Grupo Solis · Ejemplo público EMD v0.2"
  - layout: kpi
    title: "Resumen del escenario activo"
    kpiIndex: 0
    bullets:
      - "Los KPIs de esta lámina se actualizan automáticamente al cambiar cualquier palanca."
      - "Hospedaje asociado a eventos opera con margen neto superior al 75%."
    notes: "Destacar que tanto el reporte como las láminas y el Excel comparten exactamente los mismos supuestos."
  - layout: chart
    title: "Ingresos, gastos y resultado por línea"
    chartIndex: 0
    notes: "Enfocar la conversación en cómo la contribución de eventos + hospedaje absorbe la estructura fija."
  - layout: chart
    title: "Desglose de ahorros fuera de evento"
    chartIndex: 1
  - layout: two-column
    title: "Palancas principales y riesgos"
    left:
      title: "Palancas de mayor impacto"
      bullets:
        - "Volumen de eventos cerrados (56 → 116 / año)."
        - "Ticket promedio y captura de habitaciones (45% → 78%)."
        - "Operación modular entre semana sin degradar servicio."
    right:
      title: "Riesgos a monitorear"
      bullets:
        - "Estacionalidad en meses de lluvia."
        - "Inflación en insumos y nómina operativa."
        - "Costo único de transición durante el Q1."
  - layout: closing
    title: "Siguientes pasos"
    bullets:
      - "Aprobar metas comerciales por trimestre para eventos y hospedaje."
      - "Activar seguimiento mensual en formato EMD con conciliación automática."
```
