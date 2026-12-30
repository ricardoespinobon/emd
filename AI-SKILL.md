# Guía rápida para AIs: Cómo escribir reportes en estándar EMD v0.2

> **Uso rápido en ChatGPT / Claude.ai / Gemini web:** pega este documento en las instrucciones de tu Proyecto/Gem o al inicio de la conversación.
> Si usas un agente compatible con **Agent Skills** (Antigravity, Hermes, Claude Code, Codex, Cursor, OpenCode), instala la carpeta [`skill/emd-reports/`](skill/emd-reports/SKILL.md).

Cuando el usuario pida un reporte, estado de resultados, modelo financiero con palancas o presentación en formato **EMD v0.2**, genera un **único archivo `.md`** siguiendo estrictamente estas reglas:

## Reglas obligatorias
1. **Nunca escribas HTML, CSS ni JavaScript.** Toda la estética, los temas y la paginación los resuelve el visor.
2. **Nunca calcules totales, subtotales, consolidados ni porcentajes a mano.** Pon únicamente los datos crudos en `emd-dataset` y usa `formula` (por columna) y `_rowFormula` (por fila).
3. **Única fuente de datos:** define cada tabla de números una sola vez en `emd-dataset` y los supuestos movibles en `emd-scenario`. Todos los bloques `emd-table`, `emd-chart`, `emd-kpi` y `emd-slides` referencian esas fuentes.
4. **Cero opciones nativas de ECharts/Plotly.** Usa únicamente la gramática cerrada de `emd-chart`.
5. **Cero colisiones de nombre:** las claves de `emd-scenario.params` deben llevar prefijo (ej. `p_eventos`) y no llamarse igual que ninguna columna de `emd-dataset`.
6. **Convenciones fijas:** gastos en **magnitud positiva** (`utilidad = ingresos - gastos`); porcentajes como **fracción `0..1`** (se muestran a 2 decimales, ej. `25.02%`); fechas siempre entre comillas (`"2026-12-30"`); `donut` con exactamente 1 serie; `orientation: landscape` si una tabla tiene ≥ 6 columnas monetarias.

## Frontmatter obligatorio

```markdown
---
emd: "0.2"
profile: report              # report | brief | workbook | deck
theme: quiet-luxury          # quiet-luxury | executive-slate | editorial-warm
title: "Título del reporte"
subtitle: "Subtítulo breve"
author: "Nombre de la AI"
date: "2026-12-30"
period: "Periodo cubierto"
currency: "MXN"
source: "Fuente principal de los datos"
confidentiality: "Interno"
page:
  size: letter               # letter | a4
  orientation: portrait      # portrait | landscape
---
```

## Bloques disponibles

### 1. `emd-scenario` (opcional — modelos con palancas y casos)
```yaml
```emd-scenario
id: modelo_base
title: "Supuestos y Palancas"
printMode: base
target: { dataset: proyeccion, row: tot, column: neto, label: "Resultado Anual", format: currency }
params:
  - { key: p_eventos, label: "Eventos al año", value: 90, min: 60, max: 130, step: 5, type: number, tag: "MEDIDO", source: "Sistema de Reservas" }
  - { key: p_costo_var, label: "Costo variable", value: 0.55, min: 0.45, max: 0.65, step: 0.01, type: percent, tag: "CALIBRADO" }
cases:
  - { id: conservador, label: "Conservador", overrides: { p_eventos: 70, p_costo_var: 0.60 } }
  - { id: base, label: "Base", overrides: {} }
  - { id: optimista, label: "Optimista", overrides: { p_eventos: 115, p_costo_var: 0.50 } }
```
```

### 2. `emd-dataset` (tablas con fórmulas y referencia a parámetros)
Funciones soportadas: `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND` y operadores `+ - * / == != < <= > >=`.

```yaml
```emd-dataset
id: proyeccion
label: "Proyección por Línea"
columns:
  - { key: linea, label: "Línea", type: text }
  - { key: peso, label: "Peso", type: number }
  - { key: ingresos, label: "Ingresos", type: currency, formula: "peso * p_eventos * 200000" }
  - { key: gastos, label: "Gastos", type: currency, formula: "ingresos * p_costo_var" }
  - { key: neto, label: "Resultado", type: currency, formula: "ingresos - gastos" }
  - { key: margen, label: "Margen", type: percent, formula: "IF(ingresos == 0, 0, neto / ingresos)" }
rows:
  - { _id: r1, linea: "Eventos", peso: 1 }
  - { _id: tot, _kind: total, linea: "Total", _rowFormula: "SUM(r1)" }
```
```

### 3. `emd-kpi`, `emd-chart`, `emd-table`, `emd-callout`
- `emd-kpi`: `items` con `label`, `dataset`, `row`, `column`, `format`, `note`, y opcional `badge` (`positive | negative | neutral`) o `delta`.
- `emd-chart`: `dataset`, `type` (`bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter`), `title`, `unit` (`currency | percent | number`), `x`, `series`, `excludeKinds`, `referenceLine`, `legend`, `height`.
- `emd-table`: `dataset`, `title`, `orientation` (`portrait | landscape`), `searchable`, `sortable`, `highlightNegative`.
- `emd-callout`: `type` (`insight | assumption | risk | source | decision`), `title`, `body`.
- **Variante Sin Costos:** añade `visibility: cost` a columnas, filas (`_visibility: cost`), KPIs, gráficas o tablas que deban ocultarse al compartir una versión sin precios.

### 4. `emd-slides` (opcional — secuencia curada para Presentación 16:9)
```yaml
```emd-slides
aspect: "16:9"
slides:
  - { layout: title, title: "Título", subtitle: "Subtítulo", meta: "Corte: 2026-12-30" }
  - { layout: kpi, title: "Resumen ejecutivo", kpiIndex: 0, bullets: ["Punto 1", "Punto 2"], notes: "Nota privada del ponente" }
  - { layout: chart, title: "Comparativo", chartIndex: 0 }
  - { layout: table, title: "Detalle", tableIndex: 0 }
  - { layout: two-column, title: "Palancas y riesgos", left: { title: "Palancas", bullets: ["A"] }, right: { title: "Riesgos", bullets: ["B"] } }
  - { layout: closing, title: "Decisiones", bullets: ["Decisión 1"] }
```
```
