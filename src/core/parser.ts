import yaml from 'js-yaml';
import { evaluateFormula, extractDependencies } from './formula';
import { isNumericColumnType } from './format';
import type {
  CaseEvaluation,
  ComputedDataset,
  ComputedRow,
  EmdBlock,
  EmdCalloutDef,
  EmdChartDef,
  EmdColumnDef,
  EmdDatasetDef,
  EmdFrontmatter,
  EmdKpiDef,
  EmdKpiItem,
  EmdScenarioDef,
  EmdSlidesDef,
  EmdTableDef,
  ParsedEmdDocument,
  ScenarioAnalysis,
  SensitivityItem,
  ValidationIssue,
} from './types';

const VALID_FENCES = new Set([
  'emd-dataset',
  'emd-table',
  'emd-chart',
  'emd-kpi',
  'emd-callout',
  'emd-scenario',
  'emd-slides',
]);

const VALID_CHART_TYPES = new Set([
  'bar',
  'stacked_bar',
  'horizontal_bar',
  'line',
  'area',
  'waterfall',
  'donut',
  'scatter',
]);

const VALID_CALLOUT_TYPES = new Set([
  'insight',
  'assumption',
  'risk',
  'source',
  'decision',
]);

const VALID_COL_TYPES = new Set([
  'text',
  'number',
  'currency',
  'percent',
  'date',
  'badge',
]);

const VALID_SLIDE_LAYOUTS = new Set([
  'title',
  'section',
  'bullets',
  'kpi',
  'chart',
  'table',
  'two-column',
  'quote',
  'closing',
]);

function normalizeDateScalar(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

const RAW_HTML_RE = /<\s*(script|style|iframe|div|span|table|tr|td|th|svg|canvas|link|meta|object|embed)\b/i;

export function computeDataset(
  def: EmdDatasetDef,
  line: number,
  issues: ValidationIssue[],
  scenarioParams: Record<string, number> = {}
): ComputedDataset {
  const colMap = new Map<string, EmdColumnDef>();
  for (const col of def.columns) {
    if (col.key in scenarioParams) {
      issues.push({
        level: 'error',
        code: 'PARAM_COL_COLLISION',
        message: `Dataset "${def.id}": la columna "${col.key}" colisiona con un parámetro de emd-scenario del mismo nombre. Renombra uno de los dos.`,
        line,
      });
    }
    if (!col.key || !col.label) {
      issues.push({
        level: 'error',
        code: 'DATASET_COLUMN_INVALID',
        message: `Dataset "${def.id}": columna sin key o label.`,
        line,
      });
      continue;
    }
    if (!VALID_COL_TYPES.has(col.type)) {
      issues.push({
        level: 'error',
        code: 'DATASET_COLUMN_TYPE',
        message: `Dataset "${def.id}": tipo de columna no permitido "${col.type}" en "${col.key}".`,
        line,
      });
    }
    colMap.set(col.key, col);
  }

  // Topological order for column formulas
  const formulaCols = def.columns.filter((c) => c.formula);
  const colOrder: EmdColumnDef[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function visitCol(col: EmdColumnDef) {
    if (visited.has(col.key)) return;
    if (visiting.has(col.key)) {
      issues.push({
        level: 'error',
        code: 'FORMULA_CYCLE',
        message: `Dataset "${def.id}": ciclo detectado en fórmula de columna "${col.key}".`,
        line,
      });
      return;
    }
    visiting.add(col.key);
    try {
      const deps = extractDependencies(col.formula!);
      for (const dep of deps) {
        const depCol = colMap.get(dep);
        if (depCol) {
          if (depCol.formula) visitCol(depCol);
        } else if (!(dep in scenarioParams)) {
          issues.push({
            level: 'error',
            code: 'FORMULA_UNKNOWN_COL',
            message: `Dataset "${def.id}": fórmula de columna "${col.key}" referencia columna o parámetro inexistente "${dep}".`,
            line,
          });
        }
      }
    } catch (err) {
      issues.push({
        level: 'error',
        code: 'FORMULA_SYNTAX',
        message: `Dataset "${def.id}": error de sintaxis en fórmula de columna "${col.key}": ${(err as Error).message}`,
        line,
      });
    }
    visiting.delete(col.key);
    visited.add(col.key);
    colOrder.push(col);
  }

  for (const col of formulaCols) visitCol(col);

  const computedRows: ComputedRow[] = [];
  const rowById: Record<string, ComputedRow> = {};

  for (let rIdx = 0; rIdx < def.rows.length; rIdx++) {
    const raw = def.rows[rIdx];
    const kind = raw._kind ?? 'detail';
    const values: Record<string, string | number | null> = {};

    for (const col of def.columns) {
      const v = raw[col.key];
      if (v === undefined || v === null || v === '') {
        values[col.key] = null;
      } else if (v instanceof Date) {
        values[col.key] = v.toISOString().slice(0, 10);
      } else if (isNumericColumnType(col.type) && kind !== 'section') {
        const num = typeof v === 'number' ? v : Number(v);
        if (!Number.isFinite(num)) {
          issues.push({
            level: 'error',
            code: 'DATASET_NON_NUMERIC',
            message: `Dataset "${def.id}", fila ${rIdx + 1}: valor no numérico "${String(v)}" en columna "${col.key}" (${col.type}).`,
            line,
          });
          values[col.key] = null;
        } else {
          values[col.key] = num;
        }
      } else {
        values[col.key] = typeof v === 'number' ? v : String(v);
      }
    }

    if (raw._rowFormula) {
      let deps: string[] = [];
      try {
        deps = extractDependencies(raw._rowFormula);
      } catch (err) {
        issues.push({
          level: 'error',
          code: 'ROW_FORMULA_SYNTAX',
          message: `Dataset "${def.id}", fila "${raw._id ?? rIdx + 1}": ${(err as Error).message}`,
          line,
        });
      }

      for (const dep of deps) {
        if (!rowById[dep] && !(dep in scenarioParams)) {
          issues.push({
            level: 'error',
            code: 'ROW_FORMULA_UNKNOWN_ROW',
            message: `Dataset "${def.id}", fila "${raw._id ?? rIdx + 1}": _rowFormula referencia fila/parámetro inexistente o posterior "${dep}".`,
            line,
          });
        } else if (
          rowById[dep] &&
          (raw._visibility ?? 'public') === 'public' &&
          rowById[dep]._visibility !== 'public'
        ) {
          issues.push({
            level: 'warning',
            code: 'VISIBILITY_LEAK',
            message: `Dataset "${def.id}", fila pública "${raw._id ?? rIdx + 1}" depende de fila "${dep}" con visibility="${rowById[dep]._visibility}".`,
            line,
          });
        }
      }

      const isMetricRow = kind === 'metric' || raw._format === 'percent';
      for (const col of def.columns) {
        if (!isNumericColumnType(col.type)) continue;
        if (!isMetricRow && col.formula && (col.type === 'percent' || col.rowAgg === 'formula')) {
          continue;
        }
        try {
          const val = evaluateFormula(raw._rowFormula, (ident) => {
            const target = rowById[ident];
            if (target) {
              const cell = target.values[col.key];
              return typeof cell === 'number' ? cell : 0;
            }
            if (ident in scenarioParams) return scenarioParams[ident];
            return 0;
          });
          values[col.key] = val;
        } catch (err) {
          issues.push({
            level: 'error',
            code: 'ROW_FORMULA_EVAL',
            message: `Dataset "${def.id}", fila "${raw._id ?? rIdx + 1}", col "${col.key}": ${(err as Error).message}`,
            line,
          });
        }
      }

      if (!isMetricRow) {
        for (const col of colOrder) {
          if (col.type === 'percent' || col.rowAgg === 'formula') {
            try {
              values[col.key] = evaluateFormula(col.formula!, (ident) => {
                if (ident in values) {
                  const cell = values[ident];
                  return typeof cell === 'number' ? cell : 0;
                }
                if (ident in scenarioParams) return scenarioParams[ident];
                return 0;
              });
            } catch (err) {
              issues.push({
                level: 'error',
                code: 'FORMULA_EVAL',
                message: `Dataset "${def.id}", fila "${raw._id ?? rIdx + 1}", col "${col.key}": ${(err as Error).message}`,
                line,
              });
            }
          }
        }
      }
    } else if (kind !== 'section') {
      for (const col of colOrder) {
        try {
          values[col.key] = evaluateFormula(col.formula!, (ident) => {
            if (ident in values) {
              const cell = values[ident];
              return typeof cell === 'number' ? cell : 0;
            }
            if (ident in scenarioParams) return scenarioParams[ident];
            return 0;
          });
        } catch (err) {
          issues.push({
            level: 'error',
            code: 'FORMULA_EVAL',
            message: `Dataset "${def.id}", fila ${rIdx + 1}, col "${col.key}": ${(err as Error).message}`,
            line,
          });
        }
      }
    }

    const computedRow: ComputedRow = {
      _id: raw._id,
      _kind: kind,
      _format: raw._format,
      _visibility: raw._visibility ?? 'public',
      _rowFormula: raw._rowFormula,
      values,
    };
    computedRows.push(computedRow);
    if (raw._id) {
      if (rowById[raw._id]) {
        issues.push({
          level: 'error',
          code: 'DUPLICATE_ROW_ID',
          message: `Dataset "${def.id}": _id duplicado "${raw._id}".`,
          line,
        });
      }
      rowById[raw._id] = computedRow;
    }
  }

  return {
    id: def.id,
    label: def.label,
    source: def.source,
    columns: def.columns,
    rows: computedRows,
    rowById,
  };
}

export function resolveKpiValue(
  item: EmdKpiItem,
  datasets: Record<string, ComputedDataset>
): { value: string | number | null; format: EmdColumnDef['type']; currency?: string; decimals?: number } | null {
  const ds = datasets[item.dataset];
  if (!ds) return null;
  const col = ds.columns.find((c) => c.key === item.column);
  if (!col) return null;

  if (item.row !== undefined) {
    const r = ds.rowById[item.row];
    if (!r) return null;
    return {
      value: r.values[item.column] ?? null,
      format: item.format ?? r._format ?? col.type,
      currency: item.currency ?? col.currency,
      decimals: item.decimals ?? col.decimals,
    };
  }

  const excluded = new Set(item.excludeKinds ?? ['total', 'subtotal', 'metric', 'section']);
  const nums = ds.rows
    .filter((r) => !excluded.has(r._kind))
    .map((r) => r.values[item.column])
    .filter((v): v is number => typeof v === 'number');

  let aggVal = 0;
  switch (item.agg ?? 'sum') {
    case 'sum': aggVal = nums.reduce((a, b) => a + b, 0); break;
    case 'avg': aggVal = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0; break;
    case 'min': aggVal = nums.length ? Math.min(...nums) : 0; break;
    case 'max': aggVal = nums.length ? Math.max(...nums) : 0; break;
    case 'count': aggVal = nums.length; break;
  }

  return {
    value: aggVal,
    format: item.format ?? col.type,
    currency: item.currency ?? col.currency,
    decimals: item.decimals ?? col.decimals,
  };
}

export function evaluateDatasetsWithParams(
  blocks: EmdBlock[],
  params: Record<string, number>
): Record<string, ComputedDataset> {
  const out: Record<string, ComputedDataset> = {};
  const silentIssues: ValidationIssue[] = [];
  for (const blk of blocks) {
    if (blk.kind !== 'dataset') continue;
    const def = blk.data;
    if (!def.id || !Array.isArray(def.columns) || !Array.isArray(def.rows)) continue;
    out[def.id] = computeDataset(def, blk.line, silentIssues, params);
  }
  return out;
}

export function computeScenarioAnalysis(
  doc: ParsedEmdDocument,
  activeParams: Record<string, number>
): ScenarioAnalysis | null {
  const sc = doc.scenario;
  if (!sc || !sc.target) return null;

  const baseParams: Record<string, number> = {};
  for (const p of sc.params) baseParams[p.key] = p.value;

  const evalTarget = (params: Record<string, number>): number | null => {
    const datasets = evaluateDatasetsWithParams(doc.blocks, params);
    const ds = datasets[sc.target!.dataset];
    const row = ds?.rowById[sc.target!.row];
    const val = row?.values[sc.target!.column];
    return typeof val === 'number' ? val : null;
  };

  const baseTarget = evalTarget(baseParams);
  const activeTarget = evalTarget(activeParams);

  const cases: CaseEvaluation[] = (sc.cases ?? []).map((c) => {
    const merged = { ...baseParams, ...(c.overrides ?? {}) };
    const tv = evalTarget(merged);
    return {
      id: c.id,
      label: c.label,
      targetValue: tv,
      deltaVsBase: tv !== null && baseTarget !== null ? tv - baseTarget : null,
    };
  });

  const sensitivity: SensitivityItem[] = sc.params
    .map((p) => {
      const minTarget = evalTarget({ ...baseParams, [p.key]: p.min }) ?? 0;
      const maxTarget = evalTarget({ ...baseParams, [p.key]: p.max }) ?? 0;
      const bt = baseTarget ?? 0;
      return {
        key: p.key,
        label: p.label,
        tag: p.tag,
        minParam: p.min,
        baseParam: p.value,
        maxParam: p.max,
        paramType: p.type,
        minTarget,
        baseTarget: bt,
        maxTarget,
        swing: maxTarget - minTarget,
      };
    })
    .sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing));

  return { baseTarget, activeTarget, cases, sensitivity };
}

export function parseEmdDocument(
  rawMarkdown: string,
  paramOverrides?: Record<string, number>,
  opts?: { fileName?: string; strictEmd?: boolean }
): ParsedEmdDocument {
  const issues: ValidationIssue[] = [];
  const normalized = rawMarkdown.replace(/\r\n/g, '\n');

  let hasEmdFrontmatter = false;
  let frontmatter: EmdFrontmatter = {
    emd: '0.2',
    profile: 'report',
    theme: 'quiet-luxury',
    title: '',
  };
  let body = normalized;
  let bodyStartLine = 1;

  if (normalized.startsWith('---\n')) {
    const endIdx = normalized.indexOf('\n---\n', 4);
    if (endIdx === -1) {
      issues.push({
        level: 'error',
        code: 'FRONTMATTER_UNCLOSED',
        message: 'Frontmatter YAML sin cierre "---".',
        line: 1,
      });
    } else {
      const fmRaw = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 5);
      bodyStartLine = normalized.slice(0, endIdx + 5).split('\n').length;
      try {
        const parsed = yaml.load(fmRaw) as Partial<EmdFrontmatter> | null;
        if (parsed && typeof parsed === 'object') {
          if (parsed.emd) {
            hasEmdFrontmatter = true;
            if (!parsed.title) {
              issues.push({
                level: 'error',
                code: 'FRONTMATTER_MISSING_TITLE',
                message: 'Falta campo obligatorio "title" en frontmatter EMD.',
                line: 1,
              });
            }
          }
          frontmatter = {
            ...frontmatter,
            ...parsed,
            date: normalizeDateScalar(parsed.date) ?? frontmatter.date,
          };
        }
      } catch (err) {
        issues.push({
          level: 'error',
          code: 'FRONTMATTER_YAML_ERROR',
          message: `Error de YAML en frontmatter: ${(err as Error).message}`,
          line: 1,
        });
      }
    }
  }

  // Detect whether this is a conventional Markdown file (no emd frontmatter and no emd-* fences)
  const hasEmdFence = /^```emd-[a-z-]+\s*$/m.test(body);
  const isPlainMarkdown = !hasEmdFrontmatter && !hasEmdFence;

  if (!isPlainMarkdown && !hasEmdFrontmatter && opts?.strictEmd) {
    issues.push({
      level: 'error',
      code: 'FRONTMATTER_MISSING',
      message: 'El archivo EMD debe iniciar con frontmatter YAML ("---") con campo emd.',
      line: 1,
    });
  }

  // For conventional Markdown without frontmatter title, derive title from first H1 or filename
  if (!frontmatter.title) {
    const h1Match = body.match(/^\s*#\s+(.+?)\s*$/m);
    if (h1Match) {
      frontmatter.title = h1Match[1].trim();
      // Remove leading H1 from body so it isn't duplicated under the header
      body = body.replace(/^\s*#\s+.+?\n+/, '');
    } else if (opts?.fileName) {
      frontmatter.title = opts.fileName.replace(/\.(emd|md|markdown)$/i, '').replace(/[_-]+/g, ' ');
    } else {
      frontmatter.title = 'Documento Markdown';
    }
  }

  const lines = body.split('\n');
  const blocks: EmdBlock[] = [];
  let mdBuf: string[] = [];
  let mdStartLine = bodyStartLine;

  const flushMd = () => {
    const text = mdBuf.join('\n').trim();
    if (text) {
      if (!isPlainMarkdown) {
        const stripped = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
        const htmlMatch = stripped.match(RAW_HTML_RE);
        if (htmlMatch) {
          issues.push({
            level: 'error',
            code: 'FORBIDDEN_RAW_HTML',
            message: `HTML crudo no permitido en prosa EMD (<${htmlMatch[1]}>). Usa bloques declarativos emd-*.`,
            line: mdStartLine,
          });
        }
      }
      blocks.push({ kind: 'markdown', content: text, line: mdStartLine });
    }
    mdBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fenceMatch = line.match(/^```(emd-[a-z-]+)\s*$/);
    if (fenceMatch) {
      const fenceType = fenceMatch[1];
      flushMd();
      const blockLine = bodyStartLine + i;
      i++;
      const payloadLines: string[] = [];
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        payloadLines.push(lines[i]);
        i++;
      }
      if (i >= lines.length) {
        issues.push({
          level: 'error',
          code: 'UNCLOSED_FENCE',
          message: `Bloque "${fenceType}" sin cierre \`\`\`.`,
          line: blockLine,
        });
      } else {
        i++;
      }

      if (!VALID_FENCES.has(fenceType)) {
        issues.push({
          level: 'error',
          code: 'UNKNOWN_BLOCK',
          message: `Tipo de bloque desconocido "${fenceType}". Permitidos: ${[...VALID_FENCES].join(', ')}.`,
          line: blockLine,
        });
      } else {
        const payloadText = payloadLines.join('\n');
        try {
          const parsed = yaml.load(payloadText);
          if (!parsed || typeof parsed !== 'object') {
            issues.push({
              level: 'error',
              code: 'BLOCK_PAYLOAD_EMPTY',
              message: `Bloque "${fenceType}" vacío o inválido.`,
              line: blockLine,
            });
          } else {
            const kind = fenceType.replace('emd-', '') as EmdBlock['kind'];
            blocks.push({ kind, data: parsed, line: blockLine } as EmdBlock);
          }
        } catch (err) {
          issues.push({
            level: 'error',
            code: 'BLOCK_PARSE_ERROR',
            message: `Error de YAML/JSON en "${fenceType}": ${(err as Error).message}`,
            line: blockLine,
          });
        }
      }
      mdStartLine = bodyStartLine + i;
      continue;
    }

    if (mdBuf.length === 0) mdStartLine = bodyStartLine + i;
    mdBuf.push(line);
    i++;
  }
  flushMd();

  // Extract and validate emd-scenario first so datasets can resolve scenario params
  let scenario: EmdScenarioDef | undefined;
  const activeParams: Record<string, number> = {};

  for (const blk of blocks) {
    if (blk.kind !== 'scenario') continue;
    if (scenario) {
      issues.push({
        level: 'error',
        code: 'SCENARIO_DUPLICATE',
        message: 'Solo se permite un bloque emd-scenario por documento en v0.2.',
        line: blk.line,
      });
      continue;
    }
    const sc = blk.data as EmdScenarioDef;
    if (!sc.id || !Array.isArray(sc.params) || sc.params.length === 0) {
      issues.push({
        level: 'error',
        code: 'SCENARIO_SCHEMA',
        message: 'emd-scenario requiere "id" y lista no vacía "params".',
        line: blk.line,
      });
      continue;
    }
    const seenKeys = new Set<string>();
    for (const p of sc.params) {
      if (!p.key || !p.label || typeof p.value !== 'number') {
        issues.push({
          level: 'error',
          code: 'SCENARIO_PARAM_INVALID',
          message: `emd-scenario: parámetro inválido "${p.key || '(sin key)'}".`,
          line: blk.line,
        });
        continue;
      }
      if (seenKeys.has(p.key)) {
        issues.push({
          level: 'error',
          code: 'SCENARIO_PARAM_DUPLICATE',
          message: `emd-scenario: parámetro duplicado "${p.key}".`,
          line: blk.line,
        });
      }
      seenKeys.add(p.key);
      if (typeof p.min === 'number' && typeof p.max === 'number' && (p.value < p.min || p.value > p.max)) {
        issues.push({
          level: 'error',
          code: 'SCENARIO_PARAM_BOUNDS',
          message: `emd-scenario: "${p.key}" (${p.value}) fuera de rango [${p.min}, ${p.max}].`,
          line: blk.line,
        });
      }
      if (p.type === 'percent' && (p.min < 0 || p.max > 1.5)) {
        issues.push({
          level: 'warning',
          code: 'SCENARIO_PERCENT_RANGE',
          message: `emd-scenario: "${p.key}" (percent) debería expresarse como fracción 0..1 (actual: [${p.min}, ${p.max}]).`,
          line: blk.line,
        });
      }
      if (typeof p.step === 'number' && p.step <= 0) {
        issues.push({
          level: 'error',
          code: 'SCENARIO_PARAM_STEP',
          message: `emd-scenario: "${p.key}" requiere step > 0.`,
          line: blk.line,
        });
      }
      activeParams[p.key] = paramOverrides && p.key in paramOverrides ? paramOverrides[p.key] : p.value;
    }
    for (const c of sc.cases ?? []) {
      for (const k of Object.keys(c.overrides ?? {})) {
        if (!seenKeys.has(k)) {
          issues.push({
            level: 'error',
            code: 'SCENARIO_CASE_UNKNOWN_PARAM',
            message: `emd-scenario caso "${c.id}" sobrescribe parámetro inexistente "${k}".`,
            line: blk.line,
          });
        }
      }
    }
    scenario = sc;
  }

  // Compute datasets using active scenario params
  const datasets: Record<string, ComputedDataset> = {};
  for (const blk of blocks) {
    if (blk.kind !== 'dataset') continue;
    const def = blk.data as EmdDatasetDef;
    if (!def.id || !Array.isArray(def.columns) || !Array.isArray(def.rows)) {
      issues.push({
        level: 'error',
        code: 'DATASET_SCHEMA',
        message: 'Bloque emd-dataset requiere "id", "columns" (array) y "rows" (array).',
        line: blk.line,
      });
      continue;
    }
    if (datasets[def.id]) {
      issues.push({
        level: 'error',
        code: 'DATASET_DUPLICATE_ID',
        message: `Dataset con id duplicado "${def.id}".`,
        line: blk.line,
      });
      continue;
    }
    datasets[def.id] = computeDataset(def, blk.line, issues, activeParams);
  }

  // Validate scenario target reference now that datasets exist
  if (scenario?.target) {
    const tgt = scenario.target;
    const ds = datasets[tgt.dataset];
    if (!ds) {
      issues.push({
        level: 'error',
        code: 'SCENARIO_TARGET_DATASET',
        message: `emd-scenario.target referencia dataset inexistente "${tgt.dataset}".`,
      });
    } else {
      if (!ds.rowById[tgt.row]) {
        issues.push({
          level: 'error',
          code: 'SCENARIO_TARGET_ROW',
          message: `emd-scenario.target referencia fila _id inexistente "${tgt.row}" en "${tgt.dataset}".`,
        });
      }
      if (!ds.columns.some((c) => c.key === tgt.column)) {
        issues.push({
          level: 'error',
          code: 'SCENARIO_TARGET_COL',
          message: `emd-scenario.target referencia columna inexistente "${tgt.column}" en "${tgt.dataset}".`,
        });
      }
    }
  }

  // Count indexed blocks for slide validation
  const kpiCount = blocks.filter((b) => b.kind === 'kpi').length;
  const chartCount = blocks.filter((b) => b.kind === 'chart').length;
  const tableCount = blocks.filter((b) => b.kind === 'table').length;

  let slidesBlock: EmdSlidesDef | undefined;

  for (const blk of blocks) {
    if (blk.kind === 'table') {
      const t = blk.data as EmdTableDef;
      const ds = datasets[t.dataset];
      if (!ds) {
        issues.push({
          level: 'error',
          code: 'TABLE_UNKNOWN_DATASET',
          message: `emd-table referencia dataset inexistente "${t.dataset}".`,
          line: blk.line,
        });
      } else if (t.columns) {
        const keys = new Set(ds.columns.map((c) => c.key));
        for (const ck of t.columns) {
          if (!keys.has(ck)) {
            issues.push({
              level: 'error',
              code: 'TABLE_UNKNOWN_COL',
              message: `emd-table referencia columna inexistente "${ck}" en dataset "${t.dataset}".`,
              line: blk.line,
            });
          }
        }
      }
    } else if (blk.kind === 'chart') {
      const c = blk.data as EmdChartDef;
      if (!VALID_CHART_TYPES.has(c.type)) {
        issues.push({
          level: 'error',
          code: 'CHART_INVALID_TYPE',
          message: `emd-chart tipo no permitido "${c.type}". Permitidos: ${[...VALID_CHART_TYPES].join(', ')}.`,
          line: blk.line,
        });
      }
      const ds = datasets[c.dataset];
      if (!ds) {
        issues.push({
          level: 'error',
          code: 'CHART_UNKNOWN_DATASET',
          message: `emd-chart referencia dataset inexistente "${c.dataset}".`,
          line: blk.line,
        });
      } else {
        const keys = new Set(ds.columns.map((col) => col.key));
        if (!keys.has(c.x)) {
          issues.push({
            level: 'error',
            code: 'CHART_UNKNOWN_X',
            message: `emd-chart eje X "${c.x}" no existe en dataset "${c.dataset}".`,
            line: blk.line,
          });
        }
        if (!Array.isArray(c.series) || c.series.length === 0) {
          issues.push({
            level: 'error',
            code: 'CHART_EMPTY_SERIES',
            message: 'emd-chart requiere al menos una serie en "series".',
            line: blk.line,
          });
        } else {
          if (c.type === 'donut' && c.series.length > 1) {
            issues.push({
              level: 'error',
              code: 'CHART_DONUT_MULTI_SERIES',
              message: 'emd-chart tipo "donut" solo admite una serie.',
              line: blk.line,
            });
          }
          for (const s of c.series) {
            if (!keys.has(s.key)) {
              issues.push({
                level: 'error',
                code: 'CHART_UNKNOWN_SERIES',
                message: `emd-chart serie "${s.key}" no existe en dataset "${c.dataset}".`,
                line: blk.line,
              });
            }
          }
        }
      }
    } else if (blk.kind === 'kpi') {
      const k = blk.data as EmdKpiDef;
      if (!Array.isArray(k.items) || k.items.length === 0) {
        issues.push({
          level: 'error',
          code: 'KPI_EMPTY',
          message: 'emd-kpi requiere lista no vacía en "items".',
          line: blk.line,
        });
      } else {
        for (const item of k.items) {
          const ds = datasets[item.dataset];
          if (!ds) {
            issues.push({
              level: 'error',
              code: 'KPI_UNKNOWN_DATASET',
              message: `emd-kpi "${item.label}" referencia dataset inexistente "${item.dataset}".`,
              line: blk.line,
            });
            continue;
          }
          if (!ds.columns.some((c) => c.key === item.column)) {
            issues.push({
              level: 'error',
              code: 'KPI_UNKNOWN_COL',
              message: `emd-kpi "${item.label}" referencia columna inexistente "${item.column}" en "${item.dataset}".`,
              line: blk.line,
            });
          }
          if (item.row !== undefined && !ds.rowById[item.row]) {
            issues.push({
              level: 'error',
              code: 'KPI_UNKNOWN_ROW',
              message: `emd-kpi "${item.label}" referencia fila _id inexistente "${item.row}" en "${item.dataset}".`,
              line: blk.line,
            });
          }
        }
      }
    } else if (blk.kind === 'callout') {
      const co = blk.data as EmdCalloutDef;
      if (!VALID_CALLOUT_TYPES.has(co.type)) {
        issues.push({
          level: 'error',
          code: 'CALLOUT_INVALID_TYPE',
          message: `emd-callout tipo no permitido "${co.type}".`,
          line: blk.line,
        });
      }
    } else if (blk.kind === 'slides') {
      const sl = blk.data as EmdSlidesDef;
      if (!Array.isArray(sl.slides) || sl.slides.length === 0) {
        issues.push({
          level: 'error',
          code: 'SLIDES_EMPTY',
          message: 'emd-slides requiere lista no vacía en "slides".',
          line: blk.line,
        });
      } else {
        sl.slides.forEach((s, idx) => {
          if (!VALID_SLIDE_LAYOUTS.has(s.layout)) {
            issues.push({
              level: 'error',
              code: 'SLIDE_INVALID_LAYOUT',
              message: `emd-slides lámina ${idx + 1}: layout no permitido "${s.layout}".`,
              line: blk.line,
            });
          }
          if (s.kpiIndex !== undefined && (s.kpiIndex < 0 || s.kpiIndex >= kpiCount)) {
            issues.push({
              level: 'error',
              code: 'SLIDE_INVALID_KPI_INDEX',
              message: `emd-slides lámina ${idx + 1}: kpiIndex=${s.kpiIndex} fuera de rango (0..${kpiCount - 1}).`,
              line: blk.line,
            });
          }
          if (s.chartIndex !== undefined && (s.chartIndex < 0 || s.chartIndex >= chartCount)) {
            issues.push({
              level: 'error',
              code: 'SLIDE_INVALID_CHART_INDEX',
              message: `emd-slides lámina ${idx + 1}: chartIndex=${s.chartIndex} fuera de rango (0..${chartCount - 1}).`,
              line: blk.line,
            });
          }
          if (s.tableIndex !== undefined && (s.tableIndex < 0 || s.tableIndex >= tableCount)) {
            issues.push({
              level: 'error',
              code: 'SLIDE_INVALID_TABLE_INDEX',
              message: `emd-slides lámina ${idx + 1}: tableIndex=${s.tableIndex} fuera de rango (0..${tableCount - 1}).`,
              line: blk.line,
            });
          }
        });
        slidesBlock = sl;
      }
    }
  }

  return { isPlainMarkdown, frontmatter, blocks, datasets, scenario, activeParams, slidesBlock, issues };
}
