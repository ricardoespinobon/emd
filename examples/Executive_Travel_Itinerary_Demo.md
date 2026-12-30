---
emd: "0.2"
profile: report
theme: editorial-warm
title: "Executive Travel Itinerary — 4-Day Demo Trip"
subtitle: "Single-file With Costs / No Costs toggle demo"
author: "EMD Demo"
date: "2026-12-30"
period: "Feb 14 – Feb 18, 2027 (3 nights · Demo)"
currency: "USD"
source: "Synthetic demo document EMD v0.2 (fictional codes DEMO-*)"
confidentiality: "Personal · Demo"
page:
  size: letter
  orientation: portrait
  margins: "15mm"
toc: false
---

```emd-dataset
id: bookings
label: "Flights, Lodging & Transfers"
columns:
  - { key: service, label: "Service", type: text }
  - { key: schedule, label: "Dates / Schedule", type: text }
  - { key: confirmation, label: "Confirmation", type: text }
  - { key: perks, label: "Included Benefits", type: text }
  - { key: base_fare, label: "Base Fare", type: currency, currency: USD, visibility: cost }
  - { key: taxes, label: "Taxes", type: currency, currency: USD, visibility: cost }
  - { key: total_usd, label: "Total Paid", type: currency, currency: USD, visibility: cost, formula: "base_fare + taxes" }
rows:
  - { _id: v1, service: "Outbound Flight JFK → MAD (Business)", schedule: "Feb 14 · 18:45 → 08:10+1", confirmation: "DEMO-IB-4821", perks: "2 × 32 kg bags · Lounge access", base_fare: 2850, taxes: 412.50 }
  - { _id: h1, service: "Grand Plaza Hotel Madrid (Luxury)", schedule: "Feb 15 – Feb 18 (3 nights)", confirmation: "DEMO-LUX-9034", perks: "Daily breakfast (2) · $100 property credit · 16:00 late checkout", base_fare: 2640, taxes: 264.00 }
  - { _id: t1, service: "Private Airport ↔ Hotel Transfer", schedule: "Feb 15 & Feb 18", confirmation: "DEMO-TRF-112", perks: "Bilingual chauffeur · 60 min wait", base_fare: 240, taxes: 24.00 }
  - { _id: v2, service: "Return Flight MAD → JFK (Business)", schedule: "Feb 18 · 13:30 → 16:05", confirmation: "DEMO-IB-4822", perks: "2 × 32 kg bags · Fast Track", base_fare: 2790, taxes: 398.00 }
  - { _id: tot, _kind: total, service: "Trip Total", schedule: "4 days / 3 nights", confirmation: "—", perks: "$100 property credit included", _rowFormula: "SUM(v1, h1, t1, v2)" }
```

```emd-dataset
id: public_summary
label: "Key Trip Facts"
columns:
  - { key: metric, label: "Metric", type: text }
  - { key: value, label: "Value", type: number, decimals: 0 }
rows:
  - { _id: nights, metric: "Hotel nights", value: 3 }
  - { _id: credit_usd, metric: "Included property credit (USD)", value: 100 }
```

## Trip Overview

This example demonstrates the **`With costs ↔ No costs`** toggle inside a single `.md` file. Switching on **No costs** in the viewer (or exporting with `--hide-costs`) hides base fares, taxes, total paid, financial KPIs, and the budget chart — while keeping schedules, confirmation codes, and included perks like the **$100 property credit** intact.

```emd-kpi
items:
  - label: "Hotel Nights"
    dataset: public_summary
    row: nights
    column: value
    format: number
    note: "Feb 15 – Feb 18"
  - label: "Property Credit"
    dataset: public_summary
    row: credit_usd
    column: value
    format: currency
    currency: USD
    badge: { value: "Perk", sentiment: positive }
    note: "Valid for dining or spa"
  - label: "Total Base Fare"
    dataset: bookings
    row: tot
    column: base_fare
    format: currency
    currency: USD
    visibility: cost
    note: "Flights + hotel + transfers"
  - label: "Total Paid"
    dataset: bookings
    row: tot
    column: total_usd
    format: currency
    currency: USD
    visibility: cost
    note: "Includes taxes and fees"
```

```emd-table
dataset: bookings
title: "Booking Details"
caption: "Fictional confirmation codes. In No-cost mode, pricing columns hide automatically while perks remain visible."
source: "EMD v0.2 Demo"
orientation: landscape
searchable: false
sortable: false
highlightNegative: false
```

```emd-chart
dataset: bookings
type: horizontal_bar
title: "Paid Budget Breakdown (USD)"
subtitle: "Automatically hidden in No-cost mode"
unit: currency
currency: USD
x: service
series:
  - { key: total_usd, label: "Total paid" }
excludeKinds: [total]
legend: none
height: sm
visibility: cost
source: "EMD v0.2 Demo"
```

```emd-callout
type: source
title: "Cancellation & Baggage Policy"
body: "Free hotel cancellation until **72 hours before** check-in (Feb 12, 2027 15:00 local time). Guaranteed 16:00 late checkout and daily breakfast for two included."
```
