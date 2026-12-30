---
name: emd-reports
description: "Author executive reports, interactive parametric financial models, 16:9 slide decks, and spreadsheet-ready tables in a single .emd file using the EMD v0.2 standard."
version: 0.2.8
license: MIT
---

# Skill: Authoring Reports in EMD v0.2 Standard

Use this skill whenever the user asks for an executive report, P&L statement, parametric financial model with levers/scenarios, slide presentation, with/without-costs itinerary, or analytical table in **EMD (Enhanced Markdown Document)** format.

Write all human-readable titles, labels, and narrative text in the **same language the user is using**. Your output must be a **single self-contained `.emd` file** (plain UTF-8 Markdown inside) that any EMD viewer (web, desktop, or Android app) can render across three views (`Report` | `Slides` | `Sheets`), print to editorial PDF, and export to `.xlsx` with live formulas.

---

## 1. Mandatory Rules (Fail-Closed)

1. **Never write raw HTML, CSS, or JavaScript.** No `<div>`, `<table>`, `<style>`, `<script>`, `<span>`, or inline styling. The viewer handles all themes, typography, mobile responsiveness, and pagination.
2. **Never compute totals, subtotals, consolidated sums, deltas, or percentages by hand.** Put only raw inputs into `emd-dataset` and declare column `formula` and row `_rowFormula` expressions.
3. **Single source of truth:** Declare each data table once in `emd-dataset` and movable assumptions once in `emd-scenario`. Reference them by `id` from `emd-table`, `emd-chart`, `emd-kpi`, and `emd-slides`.
4. **No raw ECharts/Plotly options.** Use only the closed grammar of `emd-chart`.
5. **No name collisions:** Prefix every `emd-scenario.params` key (e.g., `p_events`, `p_margin`) so it never collides with any `emd-dataset` column key.
6. **Fixed numeric conventions:**
   - Expenses and costs are always **positive numbers** (`profit = revenue - expenses`).
   - Percentages are always **0..1 decimal fractions** (e.g., `0.245` displays as `24.50%`, never `24.5`).
   - Always quote dates in YAML (`"2026-12-30"`).
   - Use `null` for missing numeric cells (displays as `—`), never `"N/A"`.
7. **`donut` charts:** Must have **exactly 1 series** in `series`.
8. **Wide tables:** Set `orientation: landscape` on `emd-table` whenever a table has **≥ 6 numeric/currency columns**.
9. **Narrative-first file ordering:** Place `emd-dataset` and `emd-slides` blocks at the **bottom** of the `.emd` file (as a data appendix). The EMD parser resolves all datasets before rendering visuals, and putting data blocks last keeps the executive narrative readable first even in plain text.
10. **File extension:** Save generated EMD reports with the **`.emd`** extension (e.g., `Monthly_PnL_2026-11.emd`) so operating systems open them directly in EMD Viewer without colliding with plain `.md` notes.

---

## 2. Frontmatter (Line 1)

```yaml
---
emd: "0.2"
profile: report              # report | brief | workbook | deck
theme: quiet-luxury          # quiet-luxury | executive-slate | editorial-warm
title: "Clear executive title"
subtitle: "Brief scope or headline takeaway"
author: "Agent or team name"
date: "2026-12-30"
period: "Covered period"
currency: "USD"
source: "Primary data source"
confidentiality: "Internal"
page:
  size: letter               # letter | a4
  orientation: portrait      # portrait | landscape
  margins: "15mm"
toc: false
---
```

---

## 3. Block Reference

### A. `emd-scenario` (Optional — Live Levers, Cases & Sensitivity)

Use whenever the user wants interactive sliders, scenario comparison, or *"How much is each lever worth?"*:

```markdown
```emd-scenario
id: base_model
title: "Assumptions & Levers"
printMode: base
target:
  dataset: projection
  row: tot
  column: net
  label: "Annual Operating Income"
  format: currency
params:
  - { key: p_units, label: "Annual volume", value: 90, min: 60, max: 130, step: 5, type: number, unit: "units", tag: "MEASURED", source: "2026 History" }
  - { key: p_price, label: "Average price", value: 18500, min: 15000, max: 22000, step: 500, type: currency, tag: "CALIBRATED" }
  - { key: p_var_cost, label: "Variable cost (% revenue)", value: 0.54, min: 0.46, max: 0.64, step: 0.01, type: percent, tag: "CALIBRATED" }
cases:
  - { id: conservative, label: "Conservative", overrides: { p_units: 70, p_var_cost: 0.60 } }
  - { id: base, label: "Base", overrides: {} }
  - { id: optimistic, label: "Optimistic", overrides: { p_units: 115, p_var_cost: 0.49 } }
```
```

### B. `emd-dataset` (Data Tables & Formulas)

Supported operators: `+ - * / == != < <= > >=`. Functions: `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`.
Valid `_kind` values: `detail | section | subtotal | total | metric`. Valid column `type` values: `text | number | currency | percent | date | badge`.

```markdown
```emd-dataset
id: projection
label: "Projection by Line"
columns:
  - { key: line, label: "Line", type: text }
  - { key: weight, label: "Weight", type: number, decimals: 2 }
  - { key: revenue, label: "Revenue", type: currency, formula: "weight * p_units * p_price" }
  - { key: expenses, label: "Expenses", type: currency, formula: "revenue * p_var_cost" }
  - { key: net, label: "Operating Income", type: currency, formula: "revenue - expenses" }
  - { key: margin, label: "Margin", type: percent, formula: "IF(revenue == 0, 0, net / revenue)" }
rows:
  - { _id: r1, line: "Core operations", weight: 1 }
  - { _id: tot, _kind: total, line: "Total", _rowFormula: "SUM(r1)" }
```
```

> **Wide multi-site P&L pattern:** Place sites as columns and accounts as rows; compute `total` with `formula: "site_a + site_b + ..."`, and compute margin rows with `_kind: metric`, `_format: percent`, `_rowFormula: "IF(tot_rev == 0, 0, profit / tot_rev)"`.

### C. `emd-kpi`

```markdown
```emd-kpi
items:
  - label: "Operating Income"
    dataset: projection
    row: tot
    column: net
    format: currency
    note: "Active scenario"
    badge: { value: "Target", sentiment: positive }
  - label: "Operating Margin"
    dataset: projection
    row: tot
    column: margin
    format: percent
    delta: { value: "+2.4 pp vs base", sentiment: positive }
```
```

### D. `emd-table`

```markdown
```emd-table
dataset: projection
title: "Operating Projection"
caption: "Net figures excluding tax."
source: "Internal model"
orientation: portrait        # portrait | landscape
searchable: true
sortable: true
highlightNegative: true
```
```

### E. `emd-chart`

Valid types: `bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter`.

```markdown
```emd-chart
dataset: projection
type: bar
title: "Revenue, Expenses & Operating Income"
subtitle: "USD net"
unit: currency
x: line
series:
  - { key: revenue, label: "Revenue" }
  - { key: expenses, label: "Expenses" }
  - { key: net, label: "Operating Income" }
excludeKinds: [total, subtotal, metric]
referenceLine: { value: 0, label: "Break-even" }
legend: top
height: md
source: "Internal model"
```
```

### F. `emd-callout`

Valid types: `insight | assumption | risk | source | decision`.

```markdown
```emd-callout
type: decision
title: "Recommended action"
body: "Prioritize volume over unit pricing: each **+5 units** contributes more profit than an equivalent rate increase."
```
```

### G. `emd-slides` (Optional — Curated 16:9 Presentation)

Valid layouts: `title | section | bullets | kpi | chart | table | two-column | quote | closing`.
Indices `kpiIndex`, `chartIndex`, and `tableIndex` are **0-based** in document order.

```markdown
```emd-slides
aspect: "16:9"
slides:
  - { layout: title, title: "2027 Annual Plan", subtitle: "Scenarios & levers", meta: "December 2026" }
  - { layout: kpi, title: "Executive summary", kpiIndex: 0, bullets: ["Key point 1", "Key point 2"], notes: "Private speaker note" }
  - { layout: chart, title: "Comparison", chartIndex: 0 }
  - { layout: table, title: "Financial breakdown", tableIndex: 0 }
  - { layout: two-column, title: "Levers & risks", left: { title: "Levers", bullets: ["Volume", "Efficiency"] }, right: { title: "Risks", bullets: ["Seasonality", "Fixed costs"] } }
  - { layout: closing, title: "Next steps", bullets: ["Approve budget", "Track monthly closes in EMD"] }
```
```

### H. Twin Versions (`With costs ↔ No costs`)

When a document may be shared without pricing (e.g., travel itineraries, operational proposals), add `visibility: cost` to sensitive columns, rows (`_visibility: cost`), KPIs, tables, or charts while keeping schedules, codes, and perks public. Never make a public row depend by formula on a `cost` row.

---

## 4. Pre-Delivery Checklist

If the EMD CLI is available in your environment, always validate before delivering:

```bash
npm run validate -- path/to/report.emd
```

Verify all 6 items:
1. Frontmatter starts on line 1 with `emd: "0.2"`, quoted `date`, and valid `theme`.
2. Zero raw HTML tags anywhere in the document.
3. Every sum, difference, and ratio uses `formula` / `_rowFormula` (no hand-calculated totals).
4. All raw percentages are `0..1` fractions and all expenses are positive.
5. In `emd-scenario`: `min <= value <= max`, `step > 0`, no parameter/column key collisions, and valid `target`.
6. In `emd-slides`: `kpiIndex`, `chartIndex`, and `tableIndex` are within range.
