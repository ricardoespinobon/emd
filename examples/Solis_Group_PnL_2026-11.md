---
emd: "0.2"
profile: report
theme: quiet-luxury
title: "Monthly Income Statement — Solis Group"
subtitle: "Consolidated operating performance by property · Synthetic demo data"
author: "EMD Demo"
date: "2026-12-05"
period: "November 2026 (USD net)"
currency: "USD"
source: "Synthetic demo dataset EMD v0.2"
confidentiality: "Public Example"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-dataset
id: pnl_properties
label: "Income Statement by Property (USD)"
columns:
  - { key: account, label: "Account", type: text }
  - { key: oak, label: "Oak Estate", type: currency }
  - { key: overlook, label: "Mirador Villa", type: currency }
  - { key: alameda, label: "Alameda Garden", type: currency }
  - { key: horizon, label: "Horizon Hotel", type: currency }
  - { key: breeze, label: "Breeze House", type: currency }
  - { key: corp, label: "Corporate", type: currency }
  - { key: total, label: "Consolidated", type: currency, formula: "oak + overlook + alameda + horizon + breeze + corp" }
rows:
  - { _id: rev_ev, account: "Events revenue", oak: 185000, overlook: 142000, alameda: 98000, horizon: 112000, breeze: 76000, corp: 0 }
  - { _id: rev_rm, account: "Lodging revenue", oak: 0, overlook: 31000, alameda: 0, horizon: 64000, breeze: 29000, corp: 0 }
  - { _id: rev_fb, account: "Food, beverage & extras", oak: 42000, overlook: 28000, alameda: 19500, horizon: 24500, breeze: 16500, corp: 0 }
  - { _id: tot_rev, _kind: subtotal, account: "Total Revenue", _rowFormula: "SUM(rev_ev, rev_rm, rev_fb)" }
  - { _id: exp_op, account: "Direct event & operating cost", oak: 91000, overlook: 79000, alameda: 49500, horizon: 84000, breeze: 52000, corp: 0 }
  - { _id: exp_pr, account: "Payroll & benefits", oak: 38000, overlook: 36500, alameda: 24500, horizon: 51000, breeze: 28500, corp: 29500 }
  - { _id: exp_fx, account: "Rent, utilities & maintenance", oak: 21500, overlook: 24000, alameda: 18000, horizon: 39000, breeze: 19500, corp: 12500 }
  - { _id: exp_mk, account: "Sales, marketing & commissions", oak: 11000, overlook: 9500, alameda: 7200, horizon: 11500, breeze: 6800, corp: 8500 }
  - { _id: tot_exp, _kind: subtotal, account: "Total Expenses", _rowFormula: "SUM(exp_op, exp_pr, exp_fx, exp_mk)" }
  - { _id: ebit, _kind: total, account: "Operating Income", _rowFormula: "tot_rev - tot_exp" }
  - { _id: mgn, _kind: metric, _format: percent, account: "Operating Margin", _rowFormula: "IF(tot_rev == 0, 0, ebit / tot_rev)" }
```

```emd-dataset
id: property_summary
label: "Executive Summary by Property"
columns:
  - { key: property, label: "Property", type: text }
  - { key: revenue, label: "Revenue", type: currency }
  - { key: expenses, label: "Expenses", type: currency }
  - { key: income, label: "Operating Income", type: currency, formula: "revenue - expenses" }
  - { key: margin, label: "Margin", type: percent, formula: "IF(revenue == 0, 0, income / revenue)" }
rows:
  - { _id: s1, property: "Oak Estate", revenue: 227000, expenses: 161500 }
  - { _id: s2, property: "Mirador Villa", revenue: 201000, expenses: 149000 }
  - { _id: s3, property: "Alameda Garden", revenue: 117500, expenses: 99200 }
  - { _id: s4, property: "Horizon Hotel", revenue: 200500, expenses: 185500 }
  - { _id: s5, property: "Breeze House", revenue: 121500, expenses: 106800 }
  - { _id: s6, property: "Corporate", revenue: 0, expenses: 50500 }
  - { _id: tot, _kind: total, property: "Consolidated", _rowFormula: "SUM(s1, s2, s3, s4, s5, s6)" }
```

## Executive Summary

November closed with strong consolidated revenue driven by peak event demand at **Oak Estate** and **Mirador Villa**. Every subtotal, consolidated sum, and operating margin in this document is calculated automatically from `emd-dataset` with zero manual arithmetic.

```emd-kpi
items:
  - label: "Consolidated Revenue"
    dataset: pnl_properties
    row: tot_rev
    column: total
    format: currency
    note: "5 operating properties · net of tax"
    badge: { value: "Reconciled", sentiment: positive }
  - label: "Consolidated Expenses"
    dataset: pnl_properties
    row: tot_exp
    column: total
    format: currency
    note: "Includes corporate overhead"
  - label: "Operating Income"
    dataset: pnl_properties
    row: ebit
    column: total
    format: currency
    delta: { value: "+6.8% vs prior month", sentiment: positive }
  - label: "Operating Margin"
    dataset: pnl_properties
    row: mgn
    column: total
    format: percent
    note: "On net revenue"
```

```emd-callout
type: insight
title: "Margin concentration"
body: "**Oak Estate** and **Mirador Villa** generate over **$117k** in combined operating income. Meanwhile, **Horizon Hotel** runs at a thin 7.48% margin due to weekday hotel overhead on non-event days."
```

## Visual Breakdown by Property

```emd-chart
dataset: property_summary
type: bar
title: "Revenue, Expenses & Operating Income by Property"
subtitle: "November 2026 · USD net"
unit: currency
x: property
series:
  - { key: revenue, label: "Revenue" }
  - { key: expenses, label: "Expenses" }
  - { key: income, label: "Operating Income" }
excludeKinds: [total]
referenceLine: { value: 0, label: "Break-even" }
legend: top
height: md
source: "Solis Group synthetic dataset"
```

```emd-chart
dataset: property_summary
type: horizontal_bar
title: "Operating Income Contribution"
subtitle: "By property · USD net"
unit: currency
x: property
series:
  - { key: income, label: "Operating income" }
excludeKinds: [total]
legend: none
height: sm
source: "Solis Group synthetic dataset"
```

## Detailed Income Statement

The table below sets `orientation: landscape` so PDF printing automatically switches to landscape pages without wrapping or clipping wide currency columns.

```emd-table
dataset: pnl_properties
title: "Consolidated Income Statement by Property — November 2026"
caption: "Synthetic net figures excluding tax. Expenses shown as positive values; negatives highlighted in red."
source: "Solis Group synthetic dataset"
orientation: landscape
searchable: true
sortable: false
highlightNegative: true
```

```emd-callout
type: risk
title: "Next quarter priority"
body: "Review the operating model for **Horizon Hotel**: open `Horizon_Hotel_Levers_Model_2027.md` to simulate occupancy, average event ticket, and fixed-overhead savings interactively."
```
