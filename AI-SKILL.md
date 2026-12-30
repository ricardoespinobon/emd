# AI Authoring Quick Guide: EMD v0.2 Standard

> **For ChatGPT / Claude.ai / Gemini web:** paste this guide into your Project Instructions / Custom Instructions / Gem (or at the start of a chat).
> For agents supporting **Agent Skills** (Antigravity, Hermes, Claude Code, Codex, Cursor, OpenCode), install [`skill/emd-reports/`](skill/emd-reports/SKILL.md).

Whenever the user asks for an executive report, P&L statement, parametric financial model, or slide deck in **EMD v0.2** format, generate a **single `.emd` file** (plain Markdown inside) in the user's language following these strict rules:

## Mandatory Rules
1. **Never write HTML, CSS, or JavaScript.** The viewer handles themes, layout, mobile responsiveness, and pagination.
2. **Never compute totals, subtotals, consolidated sums, or percentages manually.** Put only raw numbers in `emd-dataset` and use column `formula` + row `_rowFormula`.
3. **Single source of truth:** Define each dataset once in `emd-dataset` and movable assumptions in `emd-scenario`. Reference them by `id` from `emd-table`, `emd-chart`, `emd-kpi`, and `emd-slides`.
4. **No raw ECharts/Plotly options.** Use only the closed grammar of `emd-chart`.
5. **No name collisions:** Prefix `emd-scenario.params` keys (e.g., `p_events`) so they never match any `emd-dataset` column key.
6. **Fixed conventions:** Expenses in **positive magnitude** (`profit = revenue - expenses`); percentages as **0..1 fractions** (`0.2502` → `25.02%`); dates always quoted (`"2026-12-30"`); `donut` charts have exactly 1 series; set `orientation: landscape` for tables with ≥ 6 numeric/currency columns.
7. **Narrative-first ordering:** Place `emd-dataset` and `emd-slides` blocks at the **bottom** of the `.emd` file so the executive narrative is readable first even in plain text (the parser resolves all datasets before rendering KPIs, tables, and charts).

## Frontmatter (Line 1)

```markdown
---
emd: "0.2"
profile: report              # report | brief | workbook | deck
theme: quiet-luxury          # quiet-luxury | executive-slate | editorial-warm
title: "Report title"
subtitle: "Brief subtitle"
author: "AI name"
date: "2026-12-30"
period: "Covered period"
currency: "USD"
source: "Primary data source"
confidentiality: "Internal"
page:
  size: letter               # letter | a4
  orientation: portrait      # portrait | landscape
---
```

## Available Blocks

### 1. `emd-scenario` (optional — live levers, cases & sensitivity)
```yaml
```emd-scenario
id: base_model
title: "Assumptions & Levers"
printMode: base
target: { dataset: projection, row: tot, column: net, label: "Annual Result", format: currency }
params:
  - { key: p_events, label: "Events per year", value: 90, min: 60, max: 130, step: 5, type: number, tag: "MEASURED", source: "Booking System" }
  - { key: p_var_cost, label: "Variable cost", value: 0.55, min: 0.45, max: 0.65, step: 0.01, type: percent, tag: "CALIBRATED" }
cases:
  - { id: conservative, label: "Conservative", overrides: { p_events: 70, p_var_cost: 0.60 } }
  - { id: base, label: "Base", overrides: {} }
  - { id: optimistic, label: "Optimistic", overrides: { p_events: 115, p_var_cost: 0.50 } }
```
```

### 2. `emd-dataset` (tables with formulas & scenario parameter references)
Functions: `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`. Operators: `+ - * / == != < <= > >=`.

```yaml
```emd-dataset
id: projection
label: "Projection by Line"
columns:
  - { key: line, label: "Line", type: text }
  - { key: weight, label: "Weight", type: number }
  - { key: revenue, label: "Revenue", type: currency, formula: "weight * p_events * 20000" }
  - { key: expenses, label: "Expenses", type: currency, formula: "revenue * p_var_cost" }
  - { key: net, label: "Result", type: currency, formula: "revenue - expenses" }
  - { key: margin, label: "Margin", type: percent, formula: "IF(revenue == 0, 0, net / revenue)" }
rows:
  - { _id: r1, line: "Events", weight: 1 }
  - { _id: tot, _kind: total, line: "Total", _rowFormula: "SUM(r1)" }
```
```

### 3. `emd-kpi`, `emd-chart`, `emd-table`, `emd-callout`
- `emd-kpi`: `items` with `label`, `dataset`, `row`, `column`, `format`, `note`, plus optional `badge` (`positive | negative | neutral`) or `delta`.
- `emd-chart`: `dataset`, `type` (`bar | stacked_bar | horizontal_bar | line | area | waterfall | donut | scatter`), `title`, `unit` (`currency | percent | number`), `x`, `series`, `excludeKinds`, `referenceLine`, `legend`, `height`.
- `emd-table`: `dataset`, `title`, `orientation` (`portrait | landscape`), `searchable`, `sortable`, `highlightNegative`.
- `emd-callout`: `type` (`insight | assumption | risk | source | decision`), `title`, `body`.
- **No-Costs twin:** tag sensitive columns, rows (`_visibility: cost`), KPIs, charts, or tables with `visibility: cost`.

### 4. `emd-slides` (optional — curated 16:9 deck)
```yaml
```emd-slides
aspect: "16:9"
slides:
  - { layout: title, title: "Title", subtitle: "Subtitle", meta: "Date: 2026-12-30" }
  - { layout: kpi, title: "Executive summary", kpiIndex: 0, bullets: ["Point 1", "Point 2"], notes: "Private speaker note" }
  - { layout: chart, title: "Comparison", chartIndex: 0 }
  - { layout: table, title: "Breakdown", tableIndex: 0 }
  - { layout: two-column, title: "Levers & risks", left: { title: "Levers", bullets: ["A"] }, right: { title: "Risks", bullets: ["B"] } }
  - { layout: closing, title: "Decisions", bullets: ["Decision 1"] }
```
```
