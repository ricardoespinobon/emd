import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { buildWorkbookBuffer } from './export-xlsx';
import { formatValue } from './format';
import { resolveLocale, translate } from './i18n';
import { computeScenarioAnalysis, parseEmdDocument } from './parser';

// 1. Formatting rules
assert.equal(formatValue(-18, 'currency', { currency: 'MXN' }), '-$18.00');
assert.equal(formatValue(1234567.89, 'currency', { currency: 'MXN' }), '$1,234,567.89');
assert.equal(formatValue(-0.0000000001, 'currency', { currency: 'MXN' }), '$0.00');
assert.equal(formatValue(0.1456, 'percent'), '14.56%');
assert.equal(formatValue(null, 'currency'), '—');

// 2. Wide P&L ratios + summary ratios
const sample = `---
emd: "0.2"
profile: report
theme: quiet-luxury
title: "Test P&L"
currency: MXN
---

\`\`\`emd-dataset
id: pnl
columns:
  - { key: concepto, label: "Concepto", type: text }
  - { key: a, label: "Sede A", type: currency }
  - { key: b, label: "Sede B", type: currency }
  - { key: total, label: "Total", type: currency, formula: "a + b" }
rows:
  - { _id: ing, concepto: "Ingresos", a: 100, b: 300 }
  - { _id: gas, concepto: "Gastos", a: 80, b: 120 }
  - { _id: net, _kind: total, concepto: "Utilidad", _rowFormula: "ing - gas" }
  - { _id: mgn, _kind: metric, _format: percent, concepto: "Margen", _rowFormula: "IF(ing == 0, 0, net / ing)" }
\`\`\`

\`\`\`emd-dataset
id: sedes
columns:
  - { key: sede, label: "Sede", type: text }
  - { key: ing, label: "Ingresos", type: currency }
  - { key: gas, label: "Gastos", type: currency }
  - { key: net, label: "Neto", type: currency, formula: "ing - gas" }
  - { key: mgn, label: "Margen", type: percent, formula: "IF(ing == 0, 0, net / ing)" }
rows:
  - { _id: s1, sede: "A", ing: 100, gas: 80 }
  - { _id: s2, sede: "B", ing: 300, gas: 120 }
  - { _id: tot, _kind: total, sede: "Total", _rowFormula: "SUM(s1, s2)" }
\`\`\`
`;

const parsed = parseEmdDocument(sample);
assert.equal(parsed.issues.filter((i) => i.level === 'error').length, 0, JSON.stringify(parsed.issues));
assert.equal(parsed.datasets.pnl.rowById.net.values.total, 200);
assert.equal(parsed.datasets.pnl.rowById.mgn.values.total, 0.5);
assert.equal(parsed.datasets.sedes.rowById.tot.values.mgn, 0.5);

// 3. Scenario levers + sensitivity + live overrides (v0.2)
const scenarioDoc = `---
emd: "0.2"
profile: report
title: "Scenario Test"
currency: MXN
---

\`\`\`emd-scenario
id: sc1
target: { dataset: mod, row: tot, column: neto, label: "Neto", format: currency }
params:
  - { key: p_vol, label: "Volumen", value: 10, min: 5, max: 20, step: 1, type: number }
  - { key: p_precio, label: "Precio", value: 100, min: 80, max: 120, step: 10, type: currency }
cases:
  - { id: bear, label: "Bear", overrides: { p_vol: 5 } }
  - { id: base, label: "Base", overrides: {} }
  - { id: bull, label: "Bull", overrides: { p_vol: 20, p_precio: 120 } }
\`\`\`

\`\`\`emd-dataset
id: mod
columns:
  - { key: linea, label: "Línea", type: text }
  - { key: factor, label: "Factor", type: number }
  - { key: neto, label: "Neto", type: currency, formula: "factor * p_vol * p_precio" }
rows:
  - { _id: r1, linea: "Base", factor: 1 }
  - { _id: tot, _kind: total, linea: "Total", _rowFormula: "SUM(r1)" }
\`\`\`
`;

const scParsed = parseEmdDocument(scenarioDoc);
assert.equal(scParsed.issues.filter((i) => i.level === 'error').length, 0, JSON.stringify(scParsed.issues));
assert.equal(scParsed.datasets.mod.rowById.tot.values.neto, 1000);

const scOverride = parseEmdDocument(scenarioDoc, { p_vol: 20, p_precio: 120 });
assert.equal(scOverride.datasets.mod.rowById.tot.values.neto, 2400);

const analysis = computeScenarioAnalysis(scParsed, scParsed.activeParams);
assert.ok(analysis);
assert.equal(analysis.baseTarget, 1000);
assert.equal(analysis.cases.find((c) => c.id === 'bear')?.targetValue, 500);
assert.equal(analysis.cases.find((c) => c.id === 'bull')?.targetValue, 2400);
// Top lever by swing: p_vol (500 -> 2000 = 1500) > p_precio (800 -> 1200 = 400)
assert.equal(analysis.sensitivity[0].key, 'p_vol');
assert.equal(analysis.sensitivity[0].swing, 1500);

// 4. Param/column collision rejected
const collisionDoc = `---
emd: "0.2"
profile: report
title: "Collision"
---
\`\`\`emd-scenario
id: sc
params:
  - { key: ingresos, label: "Ingresos", value: 10, min: 0, max: 20, step: 1, type: number }
\`\`\`
\`\`\`emd-dataset
id: d
columns:
  - { key: ingresos, label: "Ingresos", type: currency }
rows:
  - { ingresos: 100 }
\`\`\`
`;
const colParsed = parseEmdDocument(collisionDoc);
assert.ok(colParsed.issues.some((i) => i.code === 'PARAM_COL_COLLISION'));

// 5. Raw HTML rejection in EMD mode + Plain Markdown accepted cleanly with 0 errors
const badHtml = `---
emd: "0.2"
profile: report
title: "Bad"
---
<div class="hack">No permitido</div>
`;
const badParsed = parseEmdDocument(badHtml);
assert.ok(badParsed.issues.some((i) => i.code === 'FORBIDDEN_RAW_HTML'));

const plainMd = `# Notas de prueba\n\nEste es un artículo **Markdown** normal sin frontmatter.\n\n| Col A | Col B |\n|---|---|\n| 1 | 2 |\n`;
const plainParsed = parseEmdDocument(plainMd, undefined, { fileName: 'notas.md' });
assert.equal(plainParsed.isPlainMarkdown, true);
assert.equal(plainParsed.frontmatter.title, 'Notas de prueba');
assert.equal(plainParsed.issues.filter((i) => i.level === 'error').length, 0);

// 6. Bilingual i18n resolution (EN default, ES for Spanish locales)
assert.equal(resolveLocale('auto', 'es-MX'), 'es');
assert.equal(resolveLocale('auto', 'en-US'), 'en');
assert.equal(resolveLocale('es', null), 'es');
assert.equal(resolveLocale('en', null), 'en');
assert.equal(translate('en', 'tabSheets'), 'Sheets');
assert.equal(translate('es', 'tabSheets'), 'Hojas');
assert.equal(translate('en', 'linesCount', { n: 42 }), '42 lines');
assert.equal(translate('es', 'linesCount', { n: 42 }), '42 líneas');

// 7. XLSX export inlines hidden/private column inputs so live formulas never produce #NAME?
const privDoc = parseEmdDocument(`---
emd: "0.2"
profile: report
title: "Private Col Formula Test"
currency: USD
---
\`\`\`emd-scenario
id: sc_priv
params:
  - { key: p_rate, label: "Rate", value: 100, min: 50, max: 200, step: 10, type: currency }
\`\`\`
\`\`\`emd-dataset
id: d1
label: "Summary"
columns:
  - { key: line, label: "Line", type: text }
  - { key: weight, label: "Weight", type: number, visibility: private }
  - { key: total, label: "Total", type: currency, formula: "weight * p_rate" }
rows:
  - { _id: r1, line: "A", weight: 3 }
  - { _id: tot, _kind: total, line: "Sum", _rowFormula: "SUM(r1)" }
\`\`\`
`);

const xlsxBytes = await buildWorkbookBuffer(privDoc, { locale: 'en' });
const wbCheck = new ExcelJS.Workbook();
await wbCheck.xlsx.load(xlsxBytes.buffer as ArrayBuffer);
const sumSheet = wbCheck.getWorksheet('Summary');
assert.ok(sumSheet);
const formulaVal = sumSheet.getCell('B5').value as { formula?: string; result?: number };
assert.equal(formulaVal.formula, '3 * Assumptions!$B$5');
assert.equal(formulaVal.result, 300);

// 8. Narrative-first layout: datasets & slides declared at the bottom resolve cleanly
const bottomDataDoc = parseEmdDocument(
  `---
emd: "0.2"
profile: report
title: "Narrative First"
currency: USD
---

## Executive Summary

Readable narrative comes first when opened in plain text.

\`\`\`emd-kpi
items:
  - { label: "Net", dataset: rev, row: tot, column: net, format: currency }
\`\`\`

\`\`\`emd-table
dataset: rev
title: "Breakdown"
\`\`\`

\`\`\`emd-dataset
id: rev
columns:
  - { key: name, label: "Name", type: text }
  - { key: gross, label: "Gross", type: currency }
  - { key: cost, label: "Cost", type: currency }
  - { key: net, label: "Net", type: currency, formula: "gross - cost" }
rows:
  - { _id: a, name: "Alpha", gross: 500, cost: 200 }
  - { _id: tot, _kind: total, name: "Total", _rowFormula: "SUM(a)" }
\`\`\`
`,
  undefined,
  { fileName: 'Narrative_First.emd' }
);
assert.equal(bottomDataDoc.issues.filter((i) => i.level === 'error').length, 0);
assert.equal(bottomDataDoc.datasets.rev.rowById.tot.values.net, 300);

console.log('ALL v0.2 SELFTESTS PASSED (formatting, P&L ratios, scenarios, sensitivity, collision check, HTML rejection, plain MD, i18n, xlsx private-col formulas, narrative-first .emd)');
