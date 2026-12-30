---
name: emd-reports
description: "Genera reportes ejecutivos, modelos financieros interactivos con palancas, presentaciones 16:9 y tablas tipo Excel en un solo archivo Markdown usando el estándar EMD v0.2."
version: 0.2.5
license: MIT
---

# Skill: Autoría de Reportes en Estándar EMD v0.2

Usa este skill siempre que el usuario solicite un reporte ejecutivo, estado de resultados (P&L), modelo financiero paramétrico con escenarios/palancas, presentación en láminas, itinerario con/sin costos o tabla analítica en formato **EMD (Enhanced Markdown Document)**.

Tu salida debe ser un **único archivo `.md` válido y autocontenido** que cualquier visor EMD (web, desktop o app Android) pueda renderizar en tres vistas (`Reporte` | `Slides` | `Hojas`), imprimir a PDF editorial y exportar a `.xlsx` con fórmulas vivas.

---

## 1. Reglas obligatorias (falla-cerrado)

1. **Nunca escribas HTML, CSS ni JavaScript.** Prohibido `<div>`, `<table>`, `<style>`, `<script>`, `<span>` o estilos inline. Toda la estética, tipografía, temas y paginación pertenecen al visor.
2. **Nunca calcules totales, subtotales, consolidados, diferencias ni porcentajes a mano.** Coloca únicamente los datos crudos en `emd-dataset` y declara `formula` (por columna) y `_rowFormula` (por fila).
3. **Única fuente de verdad:** define cada tabla de datos una sola vez en `emd-dataset` y los supuestos movibles en `emd-scenario`. Todos los bloques `emd-table`, `emd-chart`, `emd-kpi` y `emd-slides` referencian esos `id`.
4. **Cero opciones crudas de ECharts o Plotly.** Usa exclusivamente la gramática cerrada de `emd-chart`.
5. **Cero colisiones de nombres:** las claves en `emd-scenario.params` deben usar prefijo (ej. `p_eventos`, `p_margen`) y nunca llamarse igual que una columna de cualquier `emd-dataset`.
6. **Convenciones numéricas fijas:**
   - Gastos y costos siempre en **magnitud positiva** (`utilidad = ingresos - gastos`).
   - Porcentajes siempre como **fracción decimal `0..1`** (ej. `0.245` → se muestra `24.50%`, nunca `24.5`).
   - Fechas en YAML siempre entre comillas (`"2026-12-30"`).
   - Celdas sin dato explícito como `null` (se muestra `—`), nunca `"N/A"` dentro de columnas numéricas.
7. **Gráficas `donut`:** exactamente **1 serie** en `series`.
8. **Tablas anchas:** si una tabla tiene **≥ 6 columnas monetarias/numéricas**, declara `orientation: landscape` en `emd-table`.

---

## 2. Estructura de un documento EMD v0.2

### Frontmatter obligatorio (línea 1)

```yaml
---
emd: "0.2"
profile: report              # report | brief | workbook | deck
theme: quiet-luxury          # quiet-luxury | executive-slate | editorial-warm
title: "Título claro y ejecutivo"
subtitle: "Subtítulo con alcance o tesis principal"
author: "Nombre del agente o equipo"
date: "2026-12-30"
period: "Periodo analizado"
currency: "MXN"
source: "Fuente principal de los datos"
confidentiality: "Interno"
page:
  size: letter               # letter | a4
  orientation: portrait      # portrait | landscape
  margins: "15mm"
toc: false
---
```

---

## 3. Catálogo de bloques

### A. `emd-scenario` (opcional — modelos con palancas y análisis de sensibilidad)

Úsalo cuando el usuario quiera simular escenarios, mover supuestos o ver *"¿Cuánto vale cada palanca?"*:

```markdown
```emd-scenario
id: modelo_base
title: "Supuestos y Palancas"
printMode: base
target:
  dataset: proyeccion
  row: tot
  column: neto
  label: "Resultado Operativo Anual"
  format: currency
params:
  - { key: p_unidades, label: "Volumen anual", value: 90, min: 60, max: 130, step: 5, type: number, unit: "unidades", tag: "MEDIDO", source: "Histórico 2026" }
  - { key: p_precio, label: "Precio promedio", value: 185000, min: 150000, max: 220000, step: 5000, type: currency, tag: "CALIBRADO" }
  - { key: p_costo_var, label: "Costo variable (% ingreso)", value: 0.54, min: 0.46, max: 0.64, step: 0.01, type: percent, tag: "CALIBRADO" }
cases:
  - { id: conservador, label: "Conservador", overrides: { p_unidades: 70, p_costo_var: 0.60 } }
  - { id: base, label: "Base", overrides: {} }
  - { id: optimista, label: "Optimista", overrides: { p_unidades: 115, p_costo_var: 0.49 } }
```
```

### B. `emd-dataset` (tablas con fórmulas y referencias a parámetros)

Operadores soportados: `+ - * / == != < <= > >=`. Funciones: `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`.

```markdown
```emd-dataset
id: proyeccion
label: "Proyección por Línea"
columns:
  - { key: linea, label: "Línea", type: text }
  - { key: peso, label: "Peso", type: number, decimals: 2 }
  - { key: ingresos, label: "Ingresos", type: currency, formula: "peso * p_unidades * p_precio" }
  - { key: gastos, label: "Gastos", type: currency, formula: "ingresos * p_costo_var" }
  - { key: neto, label: "Resultado", type: currency, formula: "ingresos - gastos" }
  - { key: margen, label: "Margen", type: percent, formula: "IF(ingresos == 0, 0, neto / ingresos)" }
rows:
  - { _id: r1, linea: "Operación principal", peso: 1 }
  - { _id: tot, _kind: total, linea: "Total", _rowFormula: "SUM(r1)" }
```
```

> **En tablas anchas (P&L multi-sede):** pon las sedes como columnas, las partidas como filas, calcula la columna `total` con `formula: "sede_a + sede_b + ..."`, y calcula filas de margen con `_kind: metric`, `_format: percent`, `_rowFormula: "IF(ing == 0, 0, util / ing)"`.

### C. `emd-kpi` (tarjetas ejecutivas)

```markdown
```emd-kpi
items:
  - label: "Resultado Neto"
    dataset: proyeccion
    row: tot
    column: neto
    format: currency
    note: "Escenario activo"
    badge: { value: "Objetivo", sentiment: positive }
  - label: "Margen Operativo"
    dataset: proyeccion
    row: tot
    column: margen
    format: percent
    delta: { value: "+2.4 pp vs base", sentiment: positive }
```
```

### D. `emd-table` (vista tabular)

```markdown
```emd-table
dataset: proyeccion
title: "Proyección Operativa"
caption: "Cifras netas sin IVA."
source: "Modelo interno"
orientation: portrait        # portrait | landscape
searchable: true
sortable: true
highlightNegative: true
```
```

### E. `emd-chart` (gráficas interactivas vectoriales)

Tipos válidos: `bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter`.

```markdown
```emd-chart
dataset: proyeccion
type: bar
title: "Ingresos, Gastos y Resultado"
subtitle: "MXN netos"
unit: currency
x: linea
series:
  - { key: ingresos, label: "Ingresos" }
  - { key: gastos, label: "Gastos" }
  - { key: neto, label: "Resultado" }
excludeKinds: [total, subtotal, metric]
referenceLine: { value: 0, label: "Equilibrio" }
legend: top
height: md
source: "Modelo interno"
```
```

### F. `emd-callout` (notas destacadas)

Tipos válidos: `insight | assumption | risk | source | decision`.

```markdown
```emd-callout
type: decision
title: "Decisión sugerida"
body: "Priorizar volumen sobre tarifa: cada **+5 unidades** aporta más que un ajuste de precio equivalente."
```
```

### G. `emd-slides` (opcional — presentación 16:9 curada)

Layouts válidos: `title | section | bullets | kpi | chart | table | two-column | quote | closing`.
Los índices `kpiIndex`, `chartIndex` y `tableIndex` son **base 0** según el orden en que aparecen los bloques en el documento.

```markdown
```emd-slides
aspect: "16:9"
slides:
  - { layout: title, title: "Plan Anual 2027", subtitle: "Escenarios y palancas", meta: "Corte: diciembre 2026" }
  - { layout: kpi, title: "Resumen ejecutivo", kpiIndex: 0, bullets: ["Punto clave 1", "Punto clave 2"], notes: "Nota privada del ponente" }
  - { layout: chart, title: "Comparativo", chartIndex: 0 }
  - { layout: table, title: "Detalle financiero", tableIndex: 0 }
  - { layout: two-column, title: "Palancas y riesgos", left: { title: "Palancas", bullets: ["Volumen", "Eficiencia"] }, right: { title: "Riesgos", bullets: ["Estacionalidad", "Costos fijos"] } }
  - { layout: closing, title: "Siguientes pasos", bullets: ["Validar presupuesto", "Revisar cierre mensual en EMD"] }
```
```

### H. Versiones gemelas `Con costos ↔ Sin costos`

Cuando el documento pueda compartirse sin precios/costos (ej. itinerarios, propuestas operativas), marca con `visibility: cost` las columnas, filas (`_visibility: cost`), KPIs, tablas o gráficas sensibles. Mantén públicos los horarios, beneficios y entregables. Nunca hagas que una fila pública dependa por fórmula de una fila marcada como `cost`.

---

## 4. Checklist de verificación antes de entregar

Si tienes acceso al CLI de EMD en el entorno, valida siempre antes de entregar al usuario:

```bash
npm run validate -- ruta/al/reporte.md
```

Verifica manualmente (o vía validador) estos 6 puntos:
1. Frontmatter empieza en línea 1 con `emd: "0.2"`, `date` entre comillas y `theme` válido.
2. Cero etiquetas HTML en el texto narrativo.
3. Todas las sumas, diferencias y porcentajes están expresadas en `formula` / `_rowFormula` (ningún total hardcodeado).
4. Todos los porcentajes crudos están en `0..1` y los gastos en signo positivo.
5. En `emd-scenario`: `min <= value <= max`, `step > 0`, sin colisiones de nombre con columnas, y `target` apunta a `dataset`/`row`/`column` reales.
6. En `emd-slides`: `kpiIndex`/`chartIndex`/`tableIndex` dentro de rango.
