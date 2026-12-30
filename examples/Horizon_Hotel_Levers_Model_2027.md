---
emd: "0.2"
profile: report
theme: executive-slate
title: "2027 Operating Levers Model — Horizon Hotel"
subtitle: "Interactive parametric simulation, sensitivity analysis & 16:9 deck · Synthetic data"
author: "EMD Demo"
date: "2026-12-30"
period: "2027 Annual Projection (USD net)"
currency: "USD"
source: "Synthetic demo model EMD v0.2"
confidentiality: "Public Example"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-scenario
id: horizon_model
title: "Assumptions & Levers — Horizon Hotel 2027"
printMode: base
target:
  dataset: line_projection
  row: tot
  column: operating_income
  label: "Annual Operating Income"
  format: currency
params:
  - key: p_events
    label: "Events hosted per year"
    value: 84
    min: 56
    max: 116
    step: 4
    type: number
    unit: "events"
    tag: "MEASURED"
    source: "2026 Booking Calendar"
  - key: p_avg_ticket
    label: "Average revenue per event"
    value: 21500
    min: 17500
    max: 26500
    step: 500
    type: currency
    tag: "CALIBRATED"
    source: "2026 Signed Contracts"
  - key: p_lodging_ratio
    label: "Lodging / event revenue ratio"
    value: 0.62
    min: 0.45
    max: 0.78
    step: 0.01
    type: percent
    tag: "MEASURED"
    source: "Event-linked room nights"
  - key: p_var_cost
    label: "Event variable cost (% revenue)"
    value: 0.54
    min: 0.46
    max: 0.62
    step: 0.01
    type: percent
    tag: "CALIBRATED"
    source: "2026 Operating Close"
  - key: p_fixed_savings
    label: "Annual off-event overhead savings"
    value: 105000
    min: 0
    max: 180000
    step: 5000
    type: currency
    tag: "ASSUMPTION"
    source: "2027 Re-engineering Plan"
cases:
  - id: conservative
    label: "Conservative"
    overrides: { p_events: 68, p_avg_ticket: 19500, p_var_cost: 0.58, p_fixed_savings: 65000 }
  - id: base
    label: "Base (Realistic)"
    overrides: {}
  - id: optimistic
    label: "Optimistic"
    overrides: { p_events: 104, p_avg_ticket: 24000, p_lodging_ratio: 0.70, p_var_cost: 0.50, p_fixed_savings: 145000 }
```

```emd-dataset
id: line_projection
label: "2027 Projection by Operating Line (USD)"
columns:
  - { key: line, label: "Operating line", type: text }
  - { key: w_ev, label: "Ev. Factor", type: number, decimals: 2, visibility: private }
  - { key: w_rm, label: "Rm. Factor", type: number, decimals: 2, visibility: private }
  - { key: f_base, label: "Fixed Base", type: currency, visibility: private }
  - { key: revenue, label: "Revenue", type: currency, formula: "w_ev * p_events * p_avg_ticket + w_rm * p_events * p_avg_ticket * p_lodging_ratio" }
  - { key: expenses, label: "Expenses", type: currency, formula: "w_ev * revenue * p_var_cost + w_rm * revenue * 0.22 + IF(f_base > 0, f_base - p_fixed_savings, 0)" }
  - { key: operating_income, label: "Operating Income", type: currency, formula: "revenue - expenses" }
  - { key: margin, label: "Margin", type: percent, formula: "IF(revenue == 0, 0, operating_income / revenue)" }
rows:
  - { _id: r_ev, line: "Events & production", w_ev: 1, w_rm: 0, f_base: 0 }
  - { _id: r_rm, line: "Event-linked lodging (42 rooms)", w_ev: 0, w_rm: 1, f_base: 0 }
  - { _id: r_fx, line: "Fixed overhead (net of savings)", w_ev: 0, w_rm: 0, f_base: 920000 }
  - { _id: tot, _kind: total, line: "Annual Operating Income", _rowFormula: "SUM(r_ev, r_rm, r_fx)" }
```

```emd-dataset
id: savings_breakdown
label: "Off-Event Savings Plan Breakdown (USD/yr)"
columns:
  - { key: item, label: "Cost item", type: text }
  - { key: annual_saving, label: "Estimated saving", type: currency }
rows:
  - { _id: a1, item: "Weekday fixed staffing shifts", annual_saving: 48000 }
  - { _id: a2, item: "Low-demand restaurant schedule", annual_saving: 32000 }
  - { _id: a3, item: "Zoned HVAC & energy controls", annual_saving: 29000 }
  - { _id: a4, item: "Scheduled preventive maintenance", annual_saving: 21000 }
  - { _id: a5, item: "On-demand linen & consumables", annual_saving: 15000 }
  - { _id: a_tot, _kind: total, item: "Identified potential", _rowFormula: "SUM(a1, a2, a3, a4, a5)" }
```

## Model Thesis

This file showcases **EMD v0.2** interactive financial modeling: move any slider in the assumptions panel (or switch between **Conservative**, **Base**, and **Optimistic** cases) and watch KPIs, tables, charts, 16:9 slides, and exported `.xlsx` formulas update from the exact same source of truth.

```emd-kpi
items:
  - label: "Projected Revenue"
    dataset: line_projection
    row: tot
    column: revenue
    format: currency
    note: "Events + linked lodging"
  - label: "Total Expenses"
    dataset: line_projection
    row: tot
    column: expenses
    format: currency
    note: "Variable + net fixed overhead"
  - label: "Annual Operating Income"
    dataset: line_projection
    row: tot
    column: operating_income
    format: currency
    badge: { value: "Target", sentiment: positive }
  - label: "Operating Margin"
    dataset: line_projection
    row: tot
    column: margin
    format: percent
    note: "Live calculation"
```

## Operating Projection & Charts

```emd-table
dataset: line_projection
title: "2027 Projected Income Statement by Operating Line"
caption: "Synthetic net USD figures dynamically linked to the emd-scenario block."
source: "Horizon Hotel 2027 demo model"
orientation: portrait
searchable: false
sortable: false
highlightNegative: true
columns: [line, revenue, expenses, operating_income, margin]
```

```emd-chart
dataset: line_projection
type: bar
title: "Revenue, Expenses & Operating Income by Line"
subtitle: "Active scenario · USD net"
unit: currency
x: line
series:
  - { key: revenue, label: "Revenue" }
  - { key: expenses, label: "Expenses" }
  - { key: operating_income, label: "Operating Income" }
excludeKinds: [total]
referenceLine: { value: 0, label: "Break-even" }
legend: top
height: md
source: "Horizon Hotel 2027 demo model"
```

## Off-Event Overhead Savings Plan

```emd-chart
dataset: savings_breakdown
type: horizontal_bar
title: "Top Identified Overhead Savings"
subtitle: "Estimated annual USD"
unit: currency
x: item
series:
  - { key: annual_saving, label: "Annual saving" }
excludeKinds: [total]
legend: none
height: sm
source: "Demo operating plan"
```

```emd-callout
type: decision
title: "Strategic priority"
body: "Annual event volume and average revenue per event explain over **70% of profit variance**. Protecting booking velocity and capturing event-linked room nights outweighs marginal discounting."
```

```emd-slides
aspect: "16:9"
slides:
  - layout: title
    title: "2027 Operating Plan — Horizon Hotel"
    subtitle: "Parametric scenarios, profitability levers & overhead efficiency"
    meta: "Solis Group · EMD v0.2 Public Example"
  - layout: kpi
    title: "Active scenario overview"
    kpiIndex: 0
    bullets:
      - "Every KPI on this slide updates automatically when any assumption moves."
      - "Event-linked lodging runs above a 75% contribution margin."
    notes: "Highlight that the report, slide deck, and exported Excel file share one single source of truth."
  - layout: chart
    title: "Revenue, expenses & income by line"
    chartIndex: 0
    notes: "Focus discussion on how events + lodging contribution covers fixed overhead."
  - layout: chart
    title: "Off-event savings breakdown"
    chartIndex: 1
  - layout: two-column
    title: "Key levers & risks"
    left:
      title: "Highest-impact levers"
      bullets:
        - "Annual event volume (56 → 116 events/year)."
        - "Average event ticket & room capture (45% → 78%)."
        - "Modular weekday staffing without hurting guest scores."
    right:
      title: "Risks to watch"
      bullets:
        - "Seasonal dips during rainy months."
        - "Food & operating payroll inflation."
        - "One-time transition costs during Q1."
  - layout: closing
    title: "Next steps"
    bullets:
      - "Approve quarterly booking targets for events and lodging."
      - "Track monthly closes in EMD with automatic reconciliation."
```
