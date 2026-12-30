import ExcelJS from 'exceljs';
import type { ComputedDataset, EmdColumnDef, ParsedEmdDocument } from './types';
import { isNumericColumnType } from './format';

function colIdxToLetter(idx1: number): string {
  let n = idx1;
  let str = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    str = String.fromCharCode(65 + rem) + str;
    n = Math.floor((n - 1) / 26);
  }
  return str;
}

function sanitizeSheetName(name: string, fallback = 'Sheet'): string {
  return name.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || fallback;
}

const EXCEL_FUNCS = new Set(['SUM', 'AVG', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'IF', 'ABS', 'ROUND']);

function toExcelColFormula(
  formula: string,
  rowNumber: number,
  colLetterMap: Record<string, string>,
  paramRefMap: Record<string, string>,
  rowValues?: Record<string, string | number | null>
): string | null {
  let unresolved = false;
  let out = formula.trim();
  out = out.replace(/==/g, '=').replace(/!=/g, '<>');
  out = out.replace(/\b([a-zA-Z_][a-zA-Z0-9_-]*)\b/g, (match) => {
    const upper = match.toUpperCase();
    if (EXCEL_FUNCS.has(upper)) {
      return upper === 'AVG' ? 'AVERAGE' : upper;
    }
    if (colLetterMap[match]) {
      return `${colLetterMap[match]}${rowNumber}`;
    }
    if (paramRefMap[match]) {
      return paramRefMap[match];
    }
    if (rowValues && typeof rowValues[match] === 'number' && Number.isFinite(rowValues[match] as number)) {
      return String(rowValues[match]);
    }
    unresolved = true;
    return match;
  });
  return unresolved ? null : out;
}

function toExcelRowFormula(
  formula: string,
  colLetter: string,
  rowNumById: Record<string, number>,
  paramRefMap: Record<string, string>
): string | null {
  let unresolved = false;
  let out = formula.trim();
  out = out.replace(/==/g, '=').replace(/!=/g, '<>');
  out = out.replace(/\b([a-zA-Z_][a-zA-Z0-9_-]*)\b/g, (match) => {
    const upper = match.toUpperCase();
    if (EXCEL_FUNCS.has(upper)) {
      return upper === 'AVG' ? 'AVERAGE' : upper;
    }
    if (rowNumById[match] !== undefined) {
      return `${colLetter}${rowNumById[match]}`;
    }
    if (paramRefMap[match]) {
      return paramRefMap[match];
    }
    unresolved = true;
    return match;
  });
  return unresolved ? null : out;
}

function excelNumFmt(type: EmdColumnDef['type'], decimals?: number): string | undefined {
  if (type === 'currency') {
    const dec = decimals ?? 2;
    const z = dec > 0 ? '.' + '0'.repeat(dec) : '';
    return `$#,##0${z};-$#,##0${z};"$0${z}"`;
  }
  if (type === 'percent') {
    const dec = decimals ?? 2;
    const z = dec > 0 ? '.' + '0'.repeat(dec) : '';
    return `0${z}%`;
  }
  if (type === 'number') {
    const dec = decimals ?? 0;
    const z = dec > 0 ? '.' + '0'.repeat(dec) : '';
    return `#,##0${z}`;
  }
  return undefined;
}

export async function buildWorkbookBuffer(
  doc: ParsedEmdDocument,
  opts?: { hideCosts?: boolean; locale?: 'en' | 'es' }
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  const isEs = opts?.locale === 'es';
  wb.creator = doc.frontmatter.author || 'EMD Viewer';
  wb.created = new Date();

  const navy = '1F3A4D';
  const cream = 'F7F3EC';
  const borderGray = 'D9D4CB';
  const negRed = 'A63434';
  const inputBg = 'EEF4FA';

  const usedNames = new Set<string>();
  const paramRefMap: Record<string, string> = {};

  // Dedicated Assumptions / Supuestos sheet when emd-scenario exists (live cell links!)
  if (doc.scenario && doc.scenario.params.length > 0) {
    const sheetName = isEs ? 'Supuestos' : 'Assumptions';
    usedNames.add(sheetName);
    const ws = wb.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 4 }] });

    ws.getCell(1, 1).value =
      doc.scenario.title || `${sheetName} — ${doc.frontmatter.title}`;
    ws.getCell(1, 1).font = { name: 'Calibri', size: 13, bold: true, color: { argb: `FF${navy}` } };
    ws.getCell(2, 1).value = isEs
      ? 'Edita los valores en la columna B (fondo azul claro) para recalcular todo el libro.'
      : 'Edit values in column B (light blue cells) to recalculate the entire workbook.';
    ws.getCell(2, 1).font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF5A6570' } };

    const headers = isEs
      ? ['Parámetro', 'Valor', 'Mínimo', 'Máximo', 'Unidad', 'Etiqueta', 'Fuente']
      : ['Parameter', 'Value', 'Min', 'Max', 'Unit', 'Tag', 'Source'];
    headers.forEach((h, i) => {
      const cell = ws.getCell(4, i + 1);
      cell.value = h;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${navy}` } };
      cell.alignment = { horizontal: i >= 1 && i <= 3 ? 'right' : 'left', vertical: 'middle' };
    });
    ws.getRow(4).height = 24;

    doc.scenario.params.forEach((p, idx) => {
      const r = 5 + idx;
      paramRefMap[p.key] = `${sheetName}!$B$${r}`;
      const val = doc.activeParams[p.key] ?? p.value;
      const fmt = excelNumFmt(p.type, p.decimals);

      ws.getCell(r, 1).value = p.label;
      ws.getCell(r, 1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1C242B' } };

      const valCell = ws.getCell(r, 2);
      valCell.value = val;
      valCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1D4ED8' } };
      valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${inputBg}` } };
      valCell.alignment = { horizontal: 'right', vertical: 'middle' };
      if (fmt) valCell.numFmt = fmt;

      const minCell = ws.getCell(r, 3);
      minCell.value = p.min;
      minCell.alignment = { horizontal: 'right', vertical: 'middle' };
      if (fmt) minCell.numFmt = fmt;

      const maxCell = ws.getCell(r, 4);
      maxCell.value = p.max;
      maxCell.alignment = { horizontal: 'right', vertical: 'middle' };
      if (fmt) maxCell.numFmt = fmt;

      ws.getCell(r, 5).value = p.unit || '';
      ws.getCell(r, 6).value = p.tag || '';
      ws.getCell(r, 7).value = p.source || '';

      for (let c = 1; c <= 7; c++) {
        ws.getCell(r, c).border = { bottom: { style: 'hair', color: { argb: `FF${borderGray}` } } };
      }
    });

    ws.getColumn(1).width = 40;
    ws.getColumn(2).width = 18;
    ws.getColumn(3).width = 16;
    ws.getColumn(4).width = 16;
    ws.getColumn(5).width = 14;
    ws.getColumn(6).width = 14;
    ws.getColumn(7).width = 34;
  }

  const datasetList: ComputedDataset[] = Object.values(doc.datasets);

  for (const ds of datasetList) {
    let baseName = sanitizeSheetName(ds.label || ds.id, isEs ? 'Hoja' : 'Sheet');
    let name = baseName;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${baseName.slice(0, 28)} ${suffix++}`;
    }
    usedNames.add(name);

    const ws = wb.addWorksheet(name, {
      views: [{ state: 'frozen', ySplit: 4 }],
    });

    const visibleCols = ds.columns.filter(
      (c) => !(opts?.hideCosts && c.visibility === 'cost') && c.visibility !== 'private'
    );

    ws.getCell(1, 1).value = doc.frontmatter.title;
    ws.getCell(1, 1).font = { name: 'Calibri', size: 13, bold: true, color: { argb: `FF${navy}` } };
    ws.getCell(2, 1).value = [ds.label || ds.id, doc.frontmatter.period, doc.frontmatter.source]
      .filter(Boolean)
      .join(' · ');
    ws.getCell(2, 1).font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF5A6570' } };

    const headerRowNum = 4;
    const colLetterMap: Record<string, string> = {};
    visibleCols.forEach((col, i) => {
      const colIdx = i + 1;
      colLetterMap[col.key] = colIdxToLetter(colIdx);
      const cell = ws.getCell(headerRowNum, colIdx);
      cell.value = col.label;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${navy}` } };
      cell.alignment = {
        horizontal: isNumericColumnType(col.type) ? 'right' : 'left',
        vertical: 'middle',
      };
    });
    ws.getRow(headerRowNum).height = 24;

    const rowNumById: Record<string, number> = {};
    const visibleRows = ds.rows.filter(
      (r) => !(opts?.hideCosts && r._visibility === 'cost') && r._visibility !== 'private'
    );

    visibleRows.forEach((r, idx) => {
      const excelRow = headerRowNum + 1 + idx;
      if (r._id) rowNumById[r._id] = excelRow;
    });

    visibleRows.forEach((r, idx) => {
      const excelRow = headerRowNum + 1 + idx;
      const isTotal = r._kind === 'total';
      const isSubtotal = r._kind === 'subtotal';
      const isMetric = r._kind === 'metric';
      const isSection = r._kind === 'section';

      visibleCols.forEach((col, cIdx) => {
        const colIdx = cIdx + 1;
        const colLetter = colIdxToLetter(colIdx);
        const cell = ws.getCell(excelRow, colIdx);
        const val = r.values[col.key];
        const effType = r._format && isNumericColumnType(col.type) ? r._format : col.type;

        if (isNumericColumnType(col.type) && !isSection) {
          let formulaStr: string | null = null;
          if (r._rowFormula) {
            const isMetricRow = isMetric || r._format === 'percent';
            if (!isMetricRow && col.formula && (col.type === 'percent' || col.rowAgg === 'formula')) {
              formulaStr = toExcelColFormula(col.formula, excelRow, colLetterMap, paramRefMap, r.values);
            } else {
              formulaStr = toExcelRowFormula(r._rowFormula, colLetter, rowNumById, paramRefMap);
            }
          } else if (col.formula) {
            formulaStr = toExcelColFormula(col.formula, excelRow, colLetterMap, paramRefMap, r.values);
          }

          if (formulaStr && typeof val === 'number') {
            cell.value = { formula: formulaStr, result: val };
          } else {
            cell.value = val ?? null;
          }
        } else {
          cell.value = val ?? null;
        }

        const isNeg = typeof val === 'number' && val < -1e-9;
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: isTotal || isSubtotal || isSection,
          italic: isMetric,
          color: { argb: isNeg ? `FF${negRed}` : isSection ? `FF${navy}` : 'FF1C242B' },
        };

        if (isTotal) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${cream}` } };
          cell.border = {
            top: { style: 'medium', color: { argb: `FF${navy}` } },
            bottom: { style: 'double', color: { argb: `FF${navy}` } },
          };
        } else if (isSubtotal) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF8F4' } };
          cell.border = {
            top: { style: 'thin', color: { argb: `FF${navy}` } },
            bottom: { style: 'thin', color: { argb: `FF${borderGray}` } },
          };
        } else {
          cell.border = {
            bottom: { style: 'hair', color: { argb: `FF${borderGray}` } },
          };
        }

        const fmt = excelNumFmt(effType, col.decimals);
        if (fmt) cell.numFmt = fmt;
        cell.alignment = {
          horizontal: isNumericColumnType(col.type) ? 'right' : 'left',
          vertical: 'middle',
        };
      });
    });

    visibleCols.forEach((col, i) => {
      const colObj = ws.getColumn(i + 1);
      let maxLen = col.label.length + 4;
      for (const r of visibleRows) {
        const v = r.values[col.key];
        const str = v === null || v === undefined ? '' : typeof v === 'number' ? '$999,999,999.00' : String(v);
        if (str.length + 3 > maxLen) maxLen = str.length + 3;
      }
      colObj.width = Math.min(Math.max(maxLen, 14), 44);
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
