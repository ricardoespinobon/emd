---
emd: "0.2"
profile: report
theme: editorial-warm
title: "Itinerario Ejecutivo — Viaje Demo 4 Días (FHR)"
subtitle: "Ejemplo de variante única Con Costos / Sin Costos desde un mismo .md"
author: "Hermes Agent + Antigravity"
date: "2026-12-30"
period: "2027-02-14 a 2027-02-18 (4 noches · Demo)"
currency: "USD"
source: "Documento demostrativo EMD v0.2 (códigos ficticios DEMO-*)"
confidentiality: "Personal · Demo"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-dataset
id: reservas
label: "Resumen de vuelos y hospedaje"
columns:
  - { key: concepto, label: "Servicio", type: text }
  - { key: fechas, label: "Fechas / Horario", type: text }
  - { key: confirmacion, label: "Confirmación", type: text }
  - { key: beneficios, label: "Beneficios incluidos", type: text }
  - { key: tarifa, label: "Tarifa base", type: currency, currency: USD, visibility: cost }
  - { key: impuestos, label: "Impuestos", type: currency, currency: USD, visibility: cost }
  - { key: total_usd, label: "Total pagado", type: currency, currency: USD, visibility: cost, formula: "tarifa + impuestos" }
rows:
  - { _id: v1, concepto: "Vuelo ida MEX → MAD (Business)", fechas: "14-feb · 18:45 → 12:10+1", confirmacion: "DEMO-IB-4821", beneficios: "2 maletas 32 kg · Sala VIP", tarifa: 2850, impuestos: 412.50 }
  - { _id: h1, concepto: "Hotel Rosewood Villa Magna (FHR)", fechas: "15-feb a 18-feb (3 noches)", confirmacion: "DEMO-FHR-9034", beneficios: "Desayuno diario (2) · $100 USD crédito FHR · Late checkout 16:00", tarifa: 2640, impuestos: 264.00 }
  - { _id: t1, concepto: "Traslado privado aeropuerto ↔ hotel", fechas: "15-feb y 18-feb", confirmacion: "DEMO-TRF-112", beneficios: "Chofer bilingüe · Espera 60 min", tarifa: 240, impuestos: 24.00 }
  - { _id: v2, concepto: "Vuelo regreso MAD → MEX (Business)", fechas: "18-feb · 13:30 → 19:05", confirmacion: "DEMO-IB-4822", beneficios: "2 maletas 32 kg · Fast Track", tarifa: 2790, impuestos: 398.00 }
  - { _id: tot, _kind: total, concepto: "Total viaje", fechas: "4 días / 3 noches", confirmacion: "—", beneficios: "Crédito FHR $100 USD incluido", _rowFormula: "SUM(v1, h1, t1, v2)" }
```

```emd-dataset
id: resumen_publico
label: "Datos clave del itinerario"
columns:
  - { key: metrica, label: "Métrica", type: text }
  - { key: valor, label: "Valor", type: number, decimals: 0 }
rows:
  - { _id: noches, metrica: "Noches de hotel", valor: 3 }
  - { _id: credito_fhr, metrica: "Crédito FHR incluido (USD)", valor: 100 }
```

## Resumen del viaje

Este ejemplo demuestra el control **`Con costos ↔ Sin costos`** en un solo archivo `.md`. Al activar **Sin costos** en la barra superior (o al exportar con `--hide-costs`), desaparecen automáticamente las columnas de tarifa, impuestos y total pagado, los KPIs financieros y la gráfica de presupuesto — mientras permanecen intactos horarios, claves de confirmación y beneficios incluidos como el **$100 USD de crédito FHR**.

```emd-kpi
items:
  - label: "Noches de hotel"
    dataset: resumen_publico
    row: noches
    column: valor
    format: number
    note: "15-feb al 18-feb · FHR"
  - label: "Crédito FHR incluido"
    dataset: resumen_publico
    row: credito_fhr
    column: valor
    format: currency
    currency: USD
    badge: { value: "Beneficio", sentiment: positive }
    note: "Aplicable en restaurante / spa"
  - label: "Tarifa base total"
    dataset: reservas
    row: tot
    column: tarifa
    format: currency
    currency: USD
    visibility: cost
    note: "Vuelos + hotel + traslados"
  - label: "Total pagado"
    dataset: reservas
    row: tot
    column: total_usd
    format: currency
    currency: USD
    visibility: cost
    note: "Incluye impuestos y tasas"
```

```emd-table
dataset: reservas
title: "Detalle de Reservaciones"
caption: "Códigos demostrativos. En modo Sin costos se ocultan las columnas de pago conservando beneficios."
source: "Demo EMD v0.2"
orientation: landscape
searchable: false
sortable: false
highlightNegative: false
```

```emd-chart
dataset: reservas
type: horizontal_bar
title: "Desglose de Presupuesto Pagado (USD)"
subtitle: "Oculto automáticamente en versión Sin costos"
unit: currency
currency: USD
x: concepto
series:
  - { key: total_usd, label: "Total pagado" }
excludeKinds: [total]
legend: none
height: sm
visibility: cost
source: "Demo EMD v0.2"
```

```emd-callout
type: source
title: "Políticas de cancelación y equipaje"
body: "Cancelación gratuita del hotel hasta **72 horas antes** del check-in (12-feb-2027 15:00 hora local). Late checkout garantizado a las 16:00 y desayuno diario para dos personas incluidos por programa Fine Hotels + Resorts."
```
