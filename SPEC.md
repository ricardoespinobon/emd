# EMD — Enhanced Markdown Document Standard (v0.2)

Estándar declarativo **AI-first** sobre **CommonMark / GFM** diseñado para que cualquier AI (Claude, ChatGPT, Gemini, Hermes, Antigravity o scripts ETL) produzca reportes ejecutivos, modelos financieros con palancas, presentaciones 16:9 y hojas de cálculo en un **único archivo `.md` portable**, y un visor local-first lo renderice en **3 vistas** (`Reporte` | `Slides` | `Hojas`), imprima a **PDF editorial** (vertical/horizontal automático o 16:9 widescreen) y exporte a **`.xlsx` real con fórmulas vivas**.

---

## Principios de diseño

1. **Archivo `.md` estándar y legible**: texto plano compatible con Git, Obsidian y cualquier editor de texto.
2. **Compatibilidad transparente con Markdown convencional**: un `.md` común sin frontmatter EMD se abre sin errores en modo lectura limpia (tablas GFM con ajuste inteligente de columnas, enlaces externos, índices internos `#ancla` y wikilinks de sección `[[#Sección]]`).
3. **Única fuente de verdad (`emd-dataset` + `emd-scenario`)**: cada cifra y supuesto se declara una sola vez. Tablas, gráficas, KPIs, láminas y hojas de Excel referencian datasets por `id`.
4. **Cero aritmética manual de la AI**: totales, subtotales, consolidados, márgenes y proyecciones se expresan como fórmulas declarativas evaluadas determinísticamente (sin `eval`).
5. **Cero HTML/CSS/JS arbitrario**: en documentos EMD, todo el diseño editorial, los temas, el responsive móvil y la paginación viven en el visor (`quiet-luxury`, `executive-slate`, `editorial-warm`).
6. **Payload dual YAML / JSON**: todo bloque `emd-*` acepta YAML o JSON válido.
7. **Tres vistas, un archivo**: un mismo `.md` funciona como **Reporte**, **Presentación 16:9** y **Libro de Hojas tipo Excel**, y exporta a PDF y `.xlsx`.

---

## 1. Frontmatter YAML

Todo documento EMD inicia en la línea 1 con frontmatter YAML entre delimitadores `---`:

```yaml
---
emd: "0.2"                 # compatible hacia atrás con "0.1"
profile: report            # report | brief | workbook | deck
theme: quiet-luxury        # quiet-luxury | executive-slate | editorial-warm
title: "Título del reporte"
subtitle: "Subtítulo breve"
author: "Nombre del autor o AI"
date: "2026-12-30"         # siempre entre comillas (ISO YYYY-MM-DD)
period: "2027 · Proyección anual"
currency: "MXN"            # código ISO (MXN, USD, EUR, etc.)
source: "Fuente principal de los datos"
confidentiality: "Interno" # opcional
page:
  size: letter             # letter | a4
  orientation: portrait    # portrait | landscape
  margins: "15mm"
toc: false                 # true | false
---
```

> **Nota sobre Markdown convencional:** Si el archivo no contiene `emd:` en su frontmatter (o carece de frontmatter), el visor lo trata como **Artículo Markdown convencional** (`0` errores) y lo renderiza con tipografía editorial, tablas responsivas e índice navegable.

---

## 2. Bloques núcleo

### 2.1 `emd-dataset` (única fuente de datos)

```yaml
```emd-dataset
id: ventas_sede
label: "Resultados por Sede"
columns:
  - { key: sede, label: "Sede", type: text }
  - { key: ingresos, label: "Ingresos", type: currency }
  - { key: gastos, label: "Gastos", type: currency }
  - { key: utilidad, label: "Utilidad", type: currency, formula: "ingresos - gastos" }
  - { key: margen, label: "Margen", type: percent, formula: "IF(ingresos == 0, 0, utilidad / ingresos)" }
rows:
  - { _id: s1, sede: "Norte", ingresos: 1250000, gastos: 780000 }
  - { _id: s2, sede: "Sur", ingresos: 980000, gastos: 690000 }
  - { _id: tot, _kind: total, sede: "Total", _rowFormula: "SUM(s1, s2)" }
```
```

**Propiedades de columna (`columns[]`)**:
- `key` *(requerido)*: identificador único de columna (sin espacios; no puede colisionar con claves de `emd-scenario.params`).
- `label` *(requerido)*: encabezado visible.
- `type`: `text | number | currency | percent | date | badge`.
- `currency`: código opcional por columna (sobreescribe el del frontmatter).
- `decimals`: número de decimales opcional (`currency`: 2 por defecto; `percent`: 2 por defecto; `number`: automático).
- `align`: `left | right | center` (opcional; por defecto texto a la izquierda y números a la derecha en alineación espejo).
- `formula`: fórmula evaluada por fila usando otras columnas de la misma fila y/o parámetros de `emd-scenario`.
- `rowAgg`: `sum | formula | none` — controla cómo se comporta la columna en filas con `_rowFormula`.
- `visibility`: `public | cost | private` (por defecto `public`).

**Propiedades especiales de fila (`rows[]`)**:
- `_id`: identificador único de la fila (referenciable desde `_rowFormula`, `emd-kpi`, `emd-scenario.target`).
- `_kind`: `detail | section | subtotal | total | metric` (define estilo visual y exclusiones en gráficas; por defecto `detail`).
- `_rowFormula`: fórmula vertical sobre filas previas por `_id` (ej. `SUM(s1, s2)`, `ing - gas`, `IF(ing == 0, 0, net / ing)`).
- `_format`: `currency | percent | number | text` (sobrescribe el formato de la fila completa, útil en filas de margen/ratio en tablas anchas).
- `_visibility`: `public | cost | private`.

### 2.2 Gramática de fórmulas (segura, sin `eval`)

El motor incluye un evaluador propio basado en lexer + parser recursivo determinista:
- **Operadores**: `+`, `-`, `*`, `/`, paréntesis `(...)`, comparaciones `==`, `!=`, `<`, `<=`, `>`, `>=`.
- **Funciones**:
  - `SUM(a, b, ...)`
  - `AVG(a, b, ...)`
  - `MIN(a, b, ...)`
  - `MAX(a, b, ...)`
  - `COUNT(a, b, ...)`
  - `IF(condicion, valor_si_true, valor_si_false)`
  - `ABS(x)`
  - `ROUND(x, decimales)`

### 2.3 Orden de evaluación y convenciones

1. Se resuelven los parámetros activos de `emd-scenario` (caso `base` en impresión por defecto, o sliders/caso activo en pantalla).
2. **Filas sin `_rowFormula`**: se evalúan las `formula` de columna en orden topológico (resolviendo identificadores primero en columnas de la fila y luego en parámetros de `emd-scenario`).
3. **Filas con `_rowFormula`**: se evalúa `_rowFormula` en cada columna numérica usando filas previas por `_id`. En filas aditivas (`subtotal`/`total`), las columnas `percent` o `rowAgg: formula` recalculan después su propia `formula` de columna (nunca se suman porcentajes).
4. **Convenciones fijas**:
   - Gastos siempre en **magnitud positiva** (`utilidad = ingresos - gastos`).
   - Porcentajes siempre como **fracción `0..1`** (`0.2502` → `25.02%`).
   - Moneda negativa siempre con signo antes del símbolo: **`-$1,234.56`**.
   - `null` / vacío → **`—`**; cero numérico → **`$0.00`**.

### 2.4 `emd-table`

```yaml
```emd-table
dataset: ventas_sede
title: "Resumen Operativo por Sede"
caption: "Cifras netas sin IVA."
source: "Contabilidad interna"
orientation: portrait        # portrait | landscape (usar landscape con >= 6 columnas de dinero)
searchable: true             # buscador integrado en pantalla
sortable: true               # ordenamiento por columna
compact: false
highlightNegative: true      # destaca negativos en rojo semántico
columns: [sede, ingresos, gastos, utilidad, margen]  # opcional; si se omite muestra todas
excludeKinds: []             # opcional: [total, subtotal, metric]
visibility: public           # public | cost | private
```
```

El visor aplica ajuste inteligente de columnas (los textos cortos de hasta 16 caracteres como fechas `Lun 21` o claves cortas no se parten en dos líneas; la tabla permite desplazamiento horizontal fluido en móvil con primera columna fija).

### 2.5 `emd-chart` (gramática cerrada, ECharts SVG vectorial)

```yaml
```emd-chart
dataset: ventas_sede
type: bar                    # bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter
title: "Ingresos y Utilidad por Sede"
subtitle: "MXN netos"
unit: currency               # currency | percent | number
currency: MXN                # opcional
x: sede                      # columna de categorías / eje X
series:
  - { key: ingresos, label: "Ingresos" }
  - { key: utilidad, label: "Utilidad" }
excludeKinds: [total, subtotal, metric]
referenceLine:               # opcional
  value: 0
  label: "Equilibrio"
legend: top                  # top | bottom | none
height: md                   # sm | md | lg
source: "Contabilidad interna"
visibility: public           # public | cost | private
```
```

> **Regla `donut`:** el tipo `donut` acepta exactamente **1 serie** en `series`.

### 2.6 `emd-kpi`

```yaml
```emd-kpi
items:
  - label: "Ingresos Totales"
    dataset: ventas_sede
    row: tot
    column: ingresos
    format: currency         # currency | percent | number
    currency: MXN            # opcional
    note: "Consolidado del periodo"
    badge: { value: "Conciliado", sentiment: positive }   # positive | negative | neutral
    delta: { value: "+8.4% vs mes anterior", sentiment: positive }
    visibility: public       # public | cost | private
```
```

### 2.7 `emd-callout`

```yaml
```emd-callout
type: insight                # insight | assumption | risk | source | decision
title: "Hallazgo principal"
body: "La sede **Norte** concentra el 56% del ingreso y sostiene un margen superior al 37%."
visibility: public           # public | cost | private
```
```

---

## 3. Bloques de modelaje y presentación (v0.2)

### 3.1 `emd-scenario` (palancas vivas, casos y sensibilidad)

Parametriza un modelo financiero completo en un solo bloque declarativo:

```yaml
```emd-scenario
id: modelo_horizonte
title: "Supuestos y Palancas — Hotel Horizonte 2027"
printMode: base              # base (determinista por defecto) | active
target:                      # métrica objetivo para "¿Cuánto vale cada palanca?"
  dataset: proyeccion_lineas
  row: total
  column: resultado
  label: "Resultado Operativo Anual"
  format: currency
params:
  - key: p_eventos_anio
    label: "Eventos al año"
    value: 85
    min: 55
    max: 120
    step: 5
    type: number
    unit: "eventos"
    tag: "MEDIDO"            # MEDIDO | CALIBRADO | PUBLICADO | SUPUESTO
    source: "Sistema de Reservas 2026"
  - key: p_costo_var
    label: "Costo variable de evento"
    value: 0.56
    min: 0.46
    max: 0.64
    step: 0.01
    type: percent
    tag: "CALIBRADO"
cases:
  - id: conservador
    label: "Conservador"
    overrides: { p_eventos_anio: 65, p_costo_var: 0.61 }
  - id: base
    label: "Base"
    overrides: {}
  - id: optimista
    label: "Optimista"
    overrides: { p_eventos_anio: 110, p_costo_var: 0.51 }
```
```

**Comportamiento:**
- **Pantalla (Web y Android)**: selector de casos, sliders y campos numéricos por palanca, recálculo instantáneo de todos los datasets, KPIs, tablas y gráficas, tabla comparativa de casos y **Panel de Sensibilidad (*"¿Cuánto vale cada palanca?"*)** evaluando el impacto individual (OAT) de `min` a `max` sobre el `target`.
- **Impresión PDF**: omite sliders HTML; imprime tabla limpia de supuestos, tabla comparativa de casos y tabla de sensibilidad por palanca.
- **Exportación `.xlsx`**: crea la hoja **`Supuestos`** al principio del libro y vincula cada parámetro en las fórmulas de las demás hojas como referencias absolutas vivas (`Supuestos!$B$...`).

### 3.2 `emd-slides` (presentación 16:9 estructurada)

Bloque opcional. Si el documento no declara `emd-slides`, la vista **Slides** genera automáticamente una presentación a partir de la portada, KPIs, encabezados `##`, tablas, gráficas y callouts. Si declara `emd-slides`, el visor sigue esa secuencia exacta:

```yaml
```emd-slides
aspect: "16:9"
slides:
  - layout: title            # title | section | bullets | kpi | chart | table | two-column | quote | closing
    title: "Plan Operativo — Hotel Horizonte"
    subtitle: "Escenarios 2027 y palancas de rentabilidad"
    meta: "Grupo Solis · Corte diciembre 2026"
  - layout: kpi
    title: "Resumen del escenario base"
    kpiIndex: 0
    bullets:
      - "Primer punto clave."
      - "Segundo punto clave."
    notes: "Nota del presentador (visible en pantalla bajo botón Notas; omitida en PDF)."
  - layout: chart
    title: "Comparativo por línea operativa"
    chartIndex: 0
  - layout: table
    title: "Proyección detallada"
    tableIndex: 0
  - layout: two-column
    title: "Palancas y riesgos"
    left:
      title: "Palancas principales"
      bullets: ["Palanca A", "Palanca B"]
    right:
      title: "Riesgos a vigilar"
      bullets: ["Riesgo 1", "Riesgo 2"]
  - layout: closing
    title: "Decisiones requeridas"
    bullets:
      - "Decisión 1"
      - "Decisión 2"
```
```

En exportación PDF modo presentación (`--mode=deck`), cada lámina se imprime en formato **16:9 widescreen** (`297mm × 167mm`) con gráficas SVG vectoriales. En Android, el botón **Pantalla completa** bloquea la orientación horizontal y usa pantalla completa real detrás de la cámara/cutout con barra flotante de navegación.

---

## 4. Visibilidad y versiones gemelas (`Con costos ↔ Sin costos`)

Cualquier columna de `emd-dataset`, fila (`_visibility`), ítem de `emd-kpi`, `emd-table`, `emd-chart` o `emd-callout` puede declarar `visibility: cost` (o `private`).

- En el visor (Web y Android), si el documento contiene elementos `visibility: cost`, aparece automáticamente el interruptor **Sin costos**.
- En CLI: `npm run export:pdf -- doc.md out.pdf --hide-costs` y `npm run export:xlsx -- doc.md out.xlsx --hide-costs`.
- El validador emite advertencia **`VISIBILITY_LEAK`** si una fila pública depende por fórmula de una fila marcada como `cost` o `private`.

---

## 5. Temas incluidos

| Tema | Paleta | Uso sugerido |
|---|---|---|
| `quiet-luxury` | Azul pizarra `#1F3A4D`, dorado `#B9975B`, papel crema `#FAF8F4` | Reportes ejecutivos, P&L, dirección general |
| `executive-slate` | Pizarra `#1E293B`, azul `#2563EB`, fondo blanco `#FFFFFF` | Modelos financieros, juntas de consejo, banca |
| `editorial-warm` | Espresso `#2D241E`, terracota `#A65D3B`, marfil `#FBF9F5` | Itinerarios, memorias, dossiers narrativos |

---

## 6. Validación falla-cerrado

El CLI (`npm run validate -- archivo.md`) y los exportadores fallan antes de producir PDF/Excel si detectan cualquier error estructural:

- `FORBIDDEN_RAW_HTML`: etiquetas HTML embebidas en modo EMD.
- `FRONTMATTER_YAML_ERROR` / `BLOCK_PARSE_ERROR`: frontmatter o bloque `emd-*` con YAML/JSON inválido.
- `DATASET_DUPLICATE_ID` / `TABLE_UNKNOWN_DATASET` / `CHART_UNKNOWN_DATASET` / `KPI_UNKNOWN_DATASET`: IDs de dataset repetidos o referencias a datasets inexistentes.
- `FORMULA_SYNTAX` / `FORMULA_EVAL` / `ROW_FORMULA_SYNTAX` / `ROW_FORMULA_EVAL` / `FORMULA_CYCLE` / `FORMULA_UNKNOWN_COL` / `ROW_FORMULA_UNKNOWN_ROW`: errores de sintaxis, evaluación, ciclos o referencias rotas en fórmulas.
- `PARAM_COL_COLLISION`: clave de `emd-scenario.params` igual a una columna de `emd-dataset`.
- `SCENARIO_PARAM_BOUNDS` / `SCENARIO_PARAM_STEP` (y warning `SCENARIO_PERCENT_RANGE`): parámetro con `value` fuera de `[min, max]` o `step <= 0`.
- `SCENARIO_CASE_UNKNOWN_PARAM` / `SCENARIO_TARGET_DATASET` / `SCENARIO_TARGET_ROW` / `SCENARIO_TARGET_COL`: override o target inexistente en `emd-scenario`.
- `CHART_DONUT_MULTI_SERIES`: gráfica `donut` con más de una serie.
- `SLIDE_INVALID_LAYOUT` / `SLIDE_INVALID_KPI_INDEX` / `SLIDE_INVALID_CHART_INDEX` / `SLIDE_INVALID_TABLE_INDEX`: layout fuera de catálogo o índice de bloque fuera de rango en `emd-slides`.
- `VISIBILITY_LEAK` *(warning)*: fila pública que referencia una fila marcada como `cost` o `private`.
