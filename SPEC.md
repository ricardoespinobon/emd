# EMD — Enhanced Markdown Document Standard (v0.2)

An **AI-first** declarative standard layered on **CommonMark / GFM** so any AI (Claude, ChatGPT, Gemini, Hermes, Antigravity, or ETL pipelines) can produce executive reports, parametric financial models, 16:9 slide decks, and structured data sheets in a **single portable `.emd` file** (plain UTF-8 Markdown inside), while a local-first viewer renders it in **3 views** (`Report` | `Slides` | `Sheets`), prints to **editorial PDF** (automatic portrait/landscape or 16:9 widescreen), and exports to **real `.xlsx` with live formulas**.

---

## Design Principles

1. **Dedicated `.emd` extension, plain Markdown inside**: `.emd` gives clean OS file association (opening directly in EMD Viewer without hijacking `.md` from Obsidian/VS Code) while staying 100% plain UTF-8 text readable in Git or any editor (`.gitattributes` maps `*.emd` to Markdown highlighting).
2. **Narrative-first file ordering**: Because the parser resolves `emd-scenario` and `emd-dataset` blocks across the full document before rendering visuals, authors should place `emd-dataset` and `emd-slides` blocks at the **bottom** of the file so anyone opening it in plain text reads the executive narrative first.
3. **Seamless plain-Markdown compatibility**: Conventional `.md` files without EMD frontmatter open with `0` errors in clean reading mode (responsive GFM tables, external links, `#anchor` TOC links, and Obsidian `[[#Section]]` wikilinks).
4. **Single source of truth (`emd-dataset` + `emd-scenario`)**: Every figure and assumption is declared once. Tables, charts, KPIs, slides, and Excel sheets reference datasets by `id`.
5. **Zero manual AI arithmetic**: Totals, subtotals, consolidated sums, margins, and projections are declared as simple formulas evaluated deterministically without `eval`.
6. **Zero arbitrary HTML/CSS/JS**: In EMD documents, layout, typography, themes, responsive mobile behavior, and pagination live exclusively in the viewer (`quiet-luxury`, `executive-slate`, `editorial-warm`).
7. **Dual YAML / JSON payloads**: Every `emd-*` fenced block accepts either valid YAML or JSON.
8. **Three views, one file**: Any `.emd` file opens as a **Report**, **16:9 Presentation**, or **Excel-like Sheets**, and exports to PDF and `.xlsx`.

---

## 1. YAML Frontmatter

An EMD document starts on line 1 with YAML frontmatter enclosed in `---`:

```yaml
---
emd: "0.2"                 # backward compatible with "0.1"
profile: report            # report | brief | workbook | deck
theme: quiet-luxury        # quiet-luxury | executive-slate | editorial-warm
title: "Report title"
subtitle: "Brief subtitle"
author: "Author or AI name"
date: "2026-12-30"         # always quoted (ISO YYYY-MM-DD)
period: "2027 · Annual projection"
currency: "USD"            # ISO code (USD, MXN, EUR, etc.)
source: "Primary data source"
confidentiality: "Internal" # optional
page:
  size: letter             # letter | a4
  orientation: portrait    # portrait | landscape
  margins: "15mm"
toc: false                 # true | false
---
```

> **Plain Markdown note:** If a `.md` file omits frontmatter or does not specify `emd:`, the viewer opens it cleanly as a **Conventional Markdown article** with `0` validation errors.

---

## 2. Core Blocks

### 2.1 `emd-dataset` (Single Source of Data)

```yaml
```emd-dataset
id: regional_sales
label: "Results by Region"
columns:
  - { key: region, label: "Region", type: text }
  - { key: revenue, label: "Revenue", type: currency }
  - { key: expenses, label: "Expenses", type: currency }
  - { key: profit, label: "Profit", type: currency, formula: "revenue - expenses" }
  - { key: margin, label: "Margin", type: percent, formula: "IF(revenue == 0, 0, profit / revenue)" }
rows:
  - { _id: r1, region: "North", revenue: 1250000, expenses: 780000 }
  - { _id: r2, region: "South", revenue: 980000, expenses: 690000 }
  - { _id: tot, _kind: total, region: "Total", _rowFormula: "SUM(r1, r2)" }
```
```

**Column properties (`columns[]`)**:
- `key` *(required)*: Unique column identifier (no spaces; cannot collide with `emd-scenario.params` keys).
- `label` *(required)*: Display header.
- `type`: `text | number | currency | percent | date | badge`.
- `currency`: Optional per-column currency code (overrides frontmatter `currency`).
- `decimals`: Optional decimal precision (`currency`: 2 default; `percent`: 2 default; `number`: automatic).
- `align`: `left | right | center` (defaults to mirror alignment: text left, numbers right).
- `formula`: Row-level expression referencing other columns in the same row and/or `emd-scenario` parameter keys.
- `rowAgg`: `sum | formula | none` — controls behavior on `_rowFormula` rows.
- `visibility`: `public | cost | private` (defaults to `public`).

**Special row properties (`rows[]`)**:
- `_id`: Unique row identifier (referenced by `_rowFormula`, `emd-kpi`, and `emd-scenario.target`).
- `_kind`: `detail | section | subtotal | total | metric` (controls styling and chart exclusions; defaults to `detail`).
- `_rowFormula`: Vertical expression across prior rows by `_id` (e.g., `SUM(r1, r2)`, `rev - exp`, `IF(rev == 0, 0, net / rev)`).
- `_format`: `currency | percent | number | text` (overrides row formatting, e.g., margin rows in wide P&L tables).
- `_visibility`: `public | cost | private`.

### 2.2 Safe Formula Grammar (Zero `eval`)

Evaluated by a deterministic built-in lexer and recursive-descent parser:
- **Operators**: `+`, `-`, `*`, `/`, parentheses `(...)`, comparisons `==`, `!=`, `<`, `<=`, `>`, `>=`.
- **Functions**:
  - `SUM(a, b, ...)`
  - `AVG(a, b, ...)`
  - `MIN(a, b, ...)`
  - `MAX(a, b, ...)`
  - `COUNT(a, b, ...)`
  - `IF(condition, value_if_true, value_if_false)`
  - `ABS(x)`
  - `ROUND(x, decimals)`

### 2.3 Evaluation Order & Conventions

1. Active `emd-scenario` parameters are resolved (`base` case for deterministic printing by default, or active UI sliders/case).
2. **Rows without `_rowFormula`**: Column `formula` expressions are evaluated in topological order (identifiers resolve first to columns in the row, then to `emd-scenario` parameters).
3. **Rows with `_rowFormula`**: `_rowFormula` runs across numeric columns using prior rows by `_id`. On additive rows (`subtotal`/`total`), `percent` columns or `rowAgg: formula` columns recompute their own column `formula` afterward (percentages are never summed).
4. **Fixed numeric conventions**:
   - Expenses/costs are stored in **positive magnitude** (`profit = revenue - expenses`).
   - Percentages are stored as **0..1 fractions** (`0.2502` → `25.02%`).
   - Negative currency always renders sign-before-symbol: **`-$1,234.56`**.
   - `null` / missing → **`—`**; numeric zero → **`$0.00`**.

### 2.4 `emd-table`

```yaml
```emd-table
dataset: regional_sales
title: "Operating Summary by Region"
caption: "Net figures excluding tax."
source: "Internal accounting"
orientation: portrait        # portrait | landscape (use landscape for >= 6 currency columns)
searchable: true
sortable: true
compact: false
highlightNegative: true
columns: [region, revenue, expenses, profit, margin]  # optional
excludeKinds: []             # optional: [total, subtotal, metric]
visibility: public           # public | cost | private
```
```

The viewer automatically sizes short non-numeric columns (≤ 16 characters, e.g., short dates or codes) on a single line without awkward wrapping, while enabling smooth horizontal scrolling on mobile with a sticky first column.

### 2.5 `emd-chart` (Closed Grammar, Vector ECharts SVG)

```yaml
```emd-chart
dataset: regional_sales
type: bar                    # bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter
title: "Revenue and Profit by Region"
subtitle: "USD net"
unit: currency               # currency | percent | number
currency: USD                # optional
x: region
series:
  - { key: revenue, label: "Revenue" }
  - { key: profit, label: "Profit" }
excludeKinds: [total, subtotal, metric]
referenceLine:               # optional
  value: 0
  label: "Break-even"
legend: top                  # top | bottom | none
height: md                   # sm | md | lg
source: "Internal accounting"
visibility: public           # public | cost | private
```
```

> **`donut` rule:** `type: donut` accepts exactly **1 series** in `series`.

### 2.6 `emd-kpi`

```yaml
```emd-kpi
items:
  - label: "Total Revenue"
    dataset: regional_sales
    row: tot
    column: revenue
    format: currency         # currency | percent | number
    currency: USD            # optional
    note: "Period consolidated"
    badge: { value: "Reconciled", sentiment: positive }   # positive | negative | neutral
    delta: { value: "+8.4% vs prior month", sentiment: positive }
    visibility: public       # public | cost | private
```
```

### 2.7 `emd-callout`

```yaml
```emd-callout
type: insight                # insight | assumption | risk | source | decision
title: "Key takeaway"
body: "The **North** region accounts for 56% of revenue while sustaining a 37%+ margin."
visibility: public           # public | cost | private
```
```

---

## 3. Modeling & Presentation Blocks (v0.2)

### 3.1 `emd-scenario` (Live Levers, Cases & Sensitivity Panel)

Declares a complete parametric financial model in one block:

```yaml
```emd-scenario
id: horizon_model
title: "Assumptions & Levers — Horizon Hotel 2027"
printMode: base              # base (deterministic default) | active
target:                      # target metric for sensitivity analysis
  dataset: line_projection
  row: tot
  column: operating_income
  label: "Annual Operating Income"
  format: currency
params:
  - key: p_events_year
    label: "Events per year"
    value: 84
    min: 56
    max: 116
    step: 4
    type: number
    unit: "events"
    tag: "MEASURED"          # MEASURED | CALIBRATED | PUBLISHED | ASSUMPTION
    source: "Booking System 2026"
  - key: p_var_cost
    label: "Event variable cost"
    value: 0.54
    min: 0.46
    max: 0.62
    step: 0.01
    type: percent
    tag: "CALIBRATED"
cases:
  - id: conservative
    label: "Conservative"
    overrides: { p_events_year: 68, p_var_cost: 0.58 }
  - id: base
    label: "Base"
    overrides: {}
  - id: optimistic
    label: "Optimistic"
    overrides: { p_events_year: 104, p_var_cost: 0.50 }
```
```

**Viewer & exporter behavior:**
- **Screen (Web & Android)**: Case selector pills, live sliders, instant recalculation of all datasets/KPIs/tables/charts, case comparison table, and one-at-a-time sensitivity table (*"How much is each lever worth?"* from `min` to `max`).
- **PDF print**: Omits HTML sliders; prints clean editorial tables for active assumptions, case comparisons, and lever sensitivity.
- **`.xlsx` export**: Generates a dedicated `Assumptions` (or `Supuestos` in Spanish) sheet and links every parameter into dataset sheet formulas via absolute cell references (`Assumptions!$B$...`).

### 3.2 `emd-slides` (Structured 16:9 Presentation)

Optional. Without `emd-slides`, the **Slides** view automatically builds a deck from the document title, KPIs, tables, charts, and callouts. When declared, the viewer follows the curated sequence:

```yaml
```emd-slides
aspect: "16:9"
slides:
  - layout: title            # title | section | bullets | kpi | chart | table | two-column | quote | closing
    title: "2027 Operating Plan — Horizon Hotel"
    subtitle: "Parametric scenarios and profitability levers"
    meta: "Solis Group · December 2026"
  - layout: kpi
    title: "Base scenario overview"
    kpiIndex: 0
    bullets:
      - "First key point."
      - "Second key point."
    notes: "Speaker note (shown under Notes button on screen; omitted from PDF)."
  - layout: chart
    title: "Performance by operating line"
    chartIndex: 0
  - layout: table
    title: "Detailed projection"
    tableIndex: 0
  - layout: two-column
    title: "Levers & risks"
    left:
      title: "Primary levers"
      bullets: ["Lever A", "Lever B"]
    right:
      title: "Key risks"
      bullets: ["Risk 1", "Risk 2"]
  - layout: closing
    title: "Decisions required"
    bullets:
      - "Decision 1"
      - "Decision 2"
```
```

In deck PDF export (`--mode=deck`), every slide prints at true **16:9 widescreen** (`297mm × 167mm`) with crisp vector SVG charts. On Android, **Fullscreen** locks landscape orientation edge-to-edge behind the display cutout with a compact floating HUD.

---

## 4. Visibility & Twin Documents (`With costs ↔ No costs`)

Any dataset column, row (`_visibility`), KPI item, table, chart, or callout can specify `visibility: cost` (or `private`).
- Whenever a document contains `visibility: cost` fields, the viewer shows a **No costs** toggle automatically.
- CLI flags: `--hide-costs` for both `export:pdf` and `export:xlsx`.
- The validator emits a **`VISIBILITY_LEAK`** warning if a public row depends by formula on a `cost` or `private` row.

---

## 5. Built-in Themes

| Theme | Palette | Recommended for |
|---|---|---|
| `quiet-luxury` | Deep slate `#1F3A4D`, warm gold `#B9975B`, cream paper `#FAF8F4` | Executive reports, P&L statements, leadership briefs |
| `executive-slate` | Slate `#1E293B`, cobalt `#2563EB`, crisp white `#FFFFFF` | Financial models, board decks, investor packets |
| `editorial-warm` | Espresso `#2D241E`, terracotta `#A65D3B`, ivory `#FBF9F5` | Itineraries, travel dossiers, narrative reports |

---

## 6. Fail-Closed Validation Codes

`npm run validate -- file.emd` and all CLI exporters abort before output if any error code is emitted by `src/core/parser.ts`:

- `FORBIDDEN_RAW_HTML`: Raw HTML tags embedded in EMD mode.
- `FRONTMATTER_YAML_ERROR` / `BLOCK_PARSE_ERROR`: Invalid YAML or JSON in frontmatter or an `emd-*` block.
- `DATASET_DUPLICATE_ID` / `TABLE_UNKNOWN_DATASET` / `CHART_UNKNOWN_DATASET` / `KPI_UNKNOWN_DATASET`: Duplicate dataset IDs or broken dataset references.
- `FORMULA_SYNTAX` / `FORMULA_EVAL` / `ROW_FORMULA_SYNTAX` / `ROW_FORMULA_EVAL` / `FORMULA_CYCLE` / `FORMULA_UNKNOWN_COL` / `ROW_FORMULA_UNKNOWN_ROW`: Invalid formula syntax, evaluation errors, circular dependencies, or unknown references.
- `PARAM_COL_COLLISION`: An `emd-scenario.params` key matches a column key in an `emd-dataset`.
- `SCENARIO_PARAM_BOUNDS` / `SCENARIO_PARAM_STEP` (plus warning `SCENARIO_PERCENT_RANGE`): Parameter `value` outside `[min, max]` or `step <= 0`.
- `SCENARIO_CASE_UNKNOWN_PARAM` / `SCENARIO_TARGET_DATASET` / `SCENARIO_TARGET_ROW` / `SCENARIO_TARGET_COL`: Invalid override or target reference in `emd-scenario`.
- `CHART_DONUT_MULTI_SERIES`: `donut` chart declared with more than one series.
- `SLIDE_INVALID_LAYOUT` / `SLIDE_INVALID_KPI_INDEX` / `SLIDE_INVALID_CHART_INDEX` / `SLIDE_INVALID_TABLE_INDEX`: Unknown slide layout or out-of-range block index in `emd-slides`.
- `VISIBILITY_LEAK` *(warning)*: Public row references a `cost` or `private` row via formula.
