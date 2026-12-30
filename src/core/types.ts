export type EmdProfile = 'report' | 'brief' | 'workbook' | 'deck';
export type EmdViewMode = 'report' | 'deck' | 'workbook';
export type EmdThemeId = 'quiet-luxury' | 'executive-slate' | 'editorial-warm';
export type EmdColumnType = 'text' | 'number' | 'currency' | 'percent' | 'date' | 'badge';
export type EmdVisibility = 'public' | 'cost' | 'private';
export type EmdRowKind = 'detail' | 'section' | 'subtotal' | 'total' | 'metric';
export type EmdChartType =
  | 'bar'
  | 'stacked_bar'
  | 'horizontal_bar'
  | 'line'
  | 'area'
  | 'waterfall'
  | 'donut'
  | 'scatter';
export type EmdCalloutType = 'insight' | 'assumption' | 'risk' | 'source' | 'decision';
export type EmdSlideLayout =
  | 'title'
  | 'section'
  | 'bullets'
  | 'kpi'
  | 'chart'
  | 'table'
  | 'two-column'
  | 'quote'
  | 'closing';

export interface EmdPageConfig {
  size?: 'letter' | 'a4';
  orientation?: 'portrait' | 'landscape';
  margins?: string;
}

export interface EmdFrontmatter {
  emd: string;
  profile: EmdProfile;
  theme?: EmdThemeId;
  title: string;
  subtitle?: string;
  author?: string;
  date?: string;
  period?: string;
  currency?: string;
  source?: string;
  confidentiality?: string;
  page?: EmdPageConfig;
  toc?: boolean;
}

export interface EmdColumnDef {
  key: string;
  label: string;
  type: EmdColumnType;
  currency?: string;
  decimals?: number;
  align?: 'left' | 'right' | 'center';
  formula?: string;
  visibility?: EmdVisibility;
  width?: string;
  rowAgg?: 'formula' | 'sum' | 'avg' | 'none';
}

export interface EmdRawRow {
  _id?: string;
  _kind?: EmdRowKind;
  _rowFormula?: string;
  _format?: EmdColumnType;
  _visibility?: EmdVisibility;
  [key: string]: unknown;
}

export interface EmdDatasetDef {
  id: string;
  label?: string;
  source?: string;
  columns: EmdColumnDef[];
  rows: EmdRawRow[];
}

export interface ComputedRow {
  _id?: string;
  _kind: EmdRowKind;
  _format?: EmdColumnType;
  _visibility: EmdVisibility;
  _rowFormula?: string;
  values: Record<string, string | number | null>;
}

export interface ComputedDataset {
  id: string;
  label?: string;
  source?: string;
  columns: EmdColumnDef[];
  rows: ComputedRow[];
  rowById: Record<string, ComputedRow>;
}

export interface EmdTableDef {
  dataset: string;
  title?: string;
  caption?: string;
  source?: string;
  orientation?: 'portrait' | 'landscape';
  searchable?: boolean;
  sortable?: boolean;
  compact?: boolean;
  columns?: string[];
  highlightNegative?: boolean;
  excludeKinds?: EmdRowKind[];
  visibility?: EmdVisibility;
}

export interface EmdChartSeries {
  key: string;
  label: string;
  color?: string;
}

export interface EmdChartDef {
  dataset: string;
  type: EmdChartType;
  title: string;
  subtitle?: string;
  unit?: 'currency' | 'percent' | 'number';
  currency?: string;
  x: string;
  series: EmdChartSeries[];
  excludeKinds?: EmdRowKind[];
  includeRows?: string[];
  referenceLine?: { value: number; label?: string };
  legend?: 'top' | 'bottom' | 'none';
  height?: 'sm' | 'md' | 'lg';
  orientation?: 'portrait' | 'landscape';
  source?: string;
  visibility?: EmdVisibility;
}

export interface EmdKpiItem {
  label: string;
  dataset: string;
  row?: string;
  column: string;
  agg?: 'sum' | 'avg' | 'min' | 'max' | 'count';
  excludeKinds?: EmdRowKind[];
  format?: EmdColumnType;
  currency?: string;
  decimals?: number;
  delta?: {
    value: string;
    sentiment?: 'positive' | 'negative' | 'neutral';
  };
  badge?: {
    value: string;
    sentiment?: 'positive' | 'negative' | 'neutral';
  };
  note?: string;
  visibility?: EmdVisibility;
}

export interface EmdKpiDef {
  items: EmdKpiItem[];
}

export interface EmdCalloutDef {
  type: EmdCalloutType;
  title: string;
  body: string;
  visibility?: EmdVisibility;
}

export interface EmdScenarioParam {
  key: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  type: 'number' | 'currency' | 'percent';
  currency?: string;
  decimals?: number;
  unit?: string;
  tag?: string;
  source?: string;
}

export interface EmdScenarioCase {
  id: string;
  label: string;
  overrides: Record<string, number>;
}

export interface EmdScenarioTarget {
  dataset: string;
  row: string;
  column: string;
  label: string;
  format?: 'currency' | 'percent' | 'number';
  currency?: string;
}

export interface EmdScenarioDef {
  id: string;
  title?: string;
  subtitle?: string;
  printMode?: 'base' | 'active';
  target?: EmdScenarioTarget;
  params: EmdScenarioParam[];
  cases?: EmdScenarioCase[];
}

export interface EmdSlideColumn {
  title?: string;
  bullets?: string[];
  body?: string;
  tableIndex?: number;
  chartIndex?: number;
}

export interface EmdSlideDef {
  layout: EmdSlideLayout;
  title: string;
  subtitle?: string;
  meta?: string;
  bullets?: string[];
  body?: string;
  quote?: string;
  attribution?: string;
  kpiIndex?: number;
  chartIndex?: number;
  tableIndex?: number;
  left?: EmdSlideColumn;
  right?: EmdSlideColumn;
  notes?: string;
  visibility?: EmdVisibility;
}

export interface EmdSlidesDef {
  aspect?: '16:9';
  slides: EmdSlideDef[];
}

export type EmdBlock =
  | { kind: 'markdown'; content: string; line: number }
  | { kind: 'dataset'; data: EmdDatasetDef; line: number }
  | { kind: 'table'; data: EmdTableDef; line: number }
  | { kind: 'chart'; data: EmdChartDef; line: number }
  | { kind: 'kpi'; data: EmdKpiDef; line: number }
  | { kind: 'callout'; data: EmdCalloutDef; line: number }
  | { kind: 'scenario'; data: EmdScenarioDef; line: number }
  | { kind: 'slides'; data: EmdSlidesDef; line: number };

export interface ValidationIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
  line?: number;
}

export interface ParsedEmdDocument {
  isPlainMarkdown: boolean;
  frontmatter: EmdFrontmatter;
  blocks: EmdBlock[];
  datasets: Record<string, ComputedDataset>;
  scenario?: EmdScenarioDef;
  activeParams: Record<string, number>;
  slidesBlock?: EmdSlidesDef;
  issues: ValidationIssue[];
}

export interface CaseEvaluation {
  id: string;
  label: string;
  targetValue: number | null;
  deltaVsBase: number | null;
}

export interface SensitivityItem {
  key: string;
  label: string;
  tag?: string;
  minParam: number;
  baseParam: number;
  maxParam: number;
  paramType: EmdScenarioParam['type'];
  minTarget: number;
  baseTarget: number;
  maxTarget: number;
  swing: number;
}

export interface ScenarioAnalysis {
  baseTarget: number | null;
  activeTarget: number | null;
  cases: CaseEvaluation[];
  sensitivity: SensitivityItem[];
}
