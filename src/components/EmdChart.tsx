import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { ComputedDataset, EmdChartDef, EmdThemeId } from '../core/types';
import { formatAxisTick, formatValue } from '../core/format';
import { useI18n } from '../core/i18n';

const THEME_PALETTES: Record<EmdThemeId, { colors: string[]; ink: string; muted: string; grid: string; neg: string }> = {
  'quiet-luxury': {
    colors: ['#1F3A4D', '#B9975B', '#4B7491', '#7A8F7B', '#8C5E58', '#6B7280'],
    ink: '#1B242C',
    muted: '#6C7782',
    grid: '#E7E1D7',
    neg: '#9E2A2B',
  },
  'executive-slate': {
    colors: ['#1E293B', '#2563EB', '#0EA5E9', '#64748B', '#0D9488', '#6366F1'],
    ink: '#0F172A',
    muted: '#64748B',
    grid: '#E2E8F0',
    neg: '#B91C1C',
  },
  'editorial-warm': {
    colors: ['#2D241E', '#A65D3B', '#C28B56', '#5F7161', '#7D6B5D', '#9B8579'],
    ink: '#231C17',
    muted: '#7B6C60',
    grid: '#E5DDD0',
    neg: '#A12F2A',
  },
};

const HEIGHT_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 240,
  md: 310,
  lg: 380,
};

function niceBound(value: number, direction: 'up' | 'down'): number {
  if (value === 0) return 0;
  const abs = Math.abs(value) * 1.15;
  const exp = Math.pow(10, Math.floor(Math.log10(abs)));
  const frac = abs / exp;
  let niceFrac = 1;
  if (frac <= 1) niceFrac = 1;
  else if (frac <= 1.2) niceFrac = 1.2;
  else if (frac <= 1.5) niceFrac = 1.5;
  else if (frac <= 2) niceFrac = 2;
  else if (frac <= 2.5) niceFrac = 2.5;
  else if (frac <= 3) niceFrac = 3;
  else if (frac <= 4) niceFrac = 4;
  else if (frac <= 5) niceFrac = 5;
  else if (frac <= 6) niceFrac = 6;
  else if (frac <= 8) niceFrac = 8;
  else niceFrac = 10;
  const bound = niceFrac * exp;
  return direction === 'down' ? -bound : bound;
}

interface Props {
  chart: EmdChartDef;
  dataset: ComputedDataset;
  theme: EmdThemeId;
  defaultCurrency?: string;
  isPrintMode?: boolean;
  hideCosts?: boolean;
  heightPx?: number;
}

export const EmdChart: React.FC<Props> = ({
  chart,
  dataset,
  theme,
  defaultCurrency = 'MXN',
  isPrintMode = false,
  hideCosts = false,
  heightPx,
}) => {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  const height = heightPx ?? HEIGHT_PX[chart.height ?? 'md'];
  const palette = THEME_PALETTES[theme] ?? THEME_PALETTES['quiet-luxury'];
  const unit = chart.unit ?? 'number';
  const currency = chart.currency ?? defaultCurrency;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const excluded = new Set(chart.excludeKinds ?? ['total', 'subtotal', 'metric', 'section']);
    const rows = dataset.rows.filter((r) => {
      if (hideCosts && r._visibility === 'cost') return false;
      if (r._visibility === 'private') return false;
      if (chart.includeRows && chart.includeRows.length > 0) {
        return r._id ? chart.includeRows.includes(r._id) : false;
      }
      return !excluded.has(r._kind);
    });

    const categories = rows.map((r) => String(r.values[chart.x] ?? '—'));
    const showLegend = chart.legend !== 'none' && (chart.series.length > 1 || chart.type === 'donut');
    const containerWidth = el.clientWidth || 640;
    const isNarrow = containerWidth < 520;

    // Compute clean headroom (~1.2x max) so tallest bar never kisses top gridline
    const allVals: number[] = [];
    rows.forEach((r) => {
      chart.series.forEach((s) => {
        const v = r.values[s.key];
        if (typeof v === 'number') allVals.push(v);
      });
    });

    const formatTooltipVal = (val: number) =>
      formatValue(val, unit, {
        currency,
        decimals: unit === 'percent' ? 2 : unit === 'currency' ? 2 : undefined,
      });

    const tooltipExtraCss = isNarrow
      ? 'max-width: 220px; white-space: normal; word-break: break-word; font-size: 11.5px; line-height: 1.35;'
      : 'max-width: 300px; white-space: normal; font-size: 12px;';

    let option: echarts.EChartsOption;

    if (chart.type === 'donut') {
      const s0 = chart.series[0];
      const pieData = rows.map((r, i) => ({
        name: String(r.values[chart.x] ?? '—'),
        value: typeof r.values[s0.key] === 'number' ? Math.max(0, r.values[s0.key] as number) : 0,
        itemStyle: { color: palette.colors[i % palette.colors.length] },
      }));

      option = {
        animation: !isPrintMode,
        color: palette.colors,
        tooltip: {
          trigger: 'item',
          confine: true,
          extraCssText: tooltipExtraCss,
          formatter: (p: unknown) => {
            const item = p as { name: string; value: number; percent: number };
            return `<strong>${item.name}</strong><br/>${formatTooltipVal(item.value)} (${item.percent}%)`;
          },
        },
        legend: showLegend
          ? {
              orient: 'horizontal',
              top: isNarrow ? undefined : 2,
              bottom: isNarrow ? 0 : undefined,
              textStyle: { color: palette.ink, fontSize: isNarrow ? 10 : 11 },
              itemWidth: 10,
              itemHeight: 10,
              itemGap: isNarrow ? 10 : 14,
            }
          : undefined,
        series: [
          {
            name: s0.label,
            type: 'pie',
            radius: isNarrow ? ['38%', '64%'] : ['44%', '72%'],
            center: ['50%', isNarrow ? '42%' : showLegend ? '58%' : '52%'],
            avoidLabelOverlap: true,
            itemStyle: { borderColor: '#ffffff', borderWidth: 2 },
            label: {
              show: true,
              color: palette.ink,
              fontSize: isNarrow ? 10 : 11,
              formatter: isNarrow ? '{d}%' : '{b}: {d}%',
            },
            data: pieData,
          },
        ],
      };
    } else {
      const isHoriz = chart.type === 'horizontal_bar';
      const isStacked = chart.type === 'stacked_bar';
      const isWaterfall = chart.type === 'waterfall';
      const isLine = chart.type === 'line' || chart.type === 'area';

      const seriesList: echarts.SeriesOption[] = [];

      if (isWaterfall) {
        const s0 = chart.series[0];
        const vals = rows.map((r) => (typeof r.values[s0.key] === 'number' ? (r.values[s0.key] as number) : 0));
        const base: number[] = [];
        const barVals: Array<{ value: number; itemStyle: { color: string } }> = [];
        let running = 0;
        vals.forEach((v) => {
          if (v >= 0) {
            base.push(running);
            barVals.push({ value: v, itemStyle: { color: palette.colors[0] } });
          } else {
            base.push(running + v);
            barVals.push({ value: Math.abs(v), itemStyle: { color: palette.neg } });
          }
          running += v;
        });

        seriesList.push(
          {
            name: 'Base',
            type: 'bar',
            stack: 'wf',
            silent: true,
            itemStyle: { color: 'transparent' },
            emphasis: { disabled: true },
            data: base,
          },
          {
            name: s0.label,
            type: 'bar',
            stack: 'wf',
            barMaxWidth: 42,
            data: barVals,
            label: {
              show: true,
              position: 'top',
              fontSize: 10,
              color: palette.ink,
              formatter: (p: unknown) => {
                const idx = (p as { dataIndex: number }).dataIndex;
                return formatAxisTick(vals[idx], unit, currency);
              },
            },
          }
        );
      } else {
        chart.series.forEach((s, idx) => {
          const rawData = rows.map((r) => {
            const v = r.values[s.key];
            return typeof v === 'number' ? v : 0;
          });
          const color = s.color || palette.colors[idx % palette.colors.length];

          // Color individual negative bars in muted red when single-series horizontal/bar
          const dataFormatted =
            !isLine && chart.series.length === 1
              ? rawData.map((v) => ({
                  value: v,
                  itemStyle: { color: v < 0 ? palette.neg : color },
                }))
              : rawData;

          const baseSeries: echarts.SeriesOption = {
            name: s.label,
            type: isLine ? 'line' : chart.type === 'scatter' ? 'scatter' : 'bar',
            stack: isStacked ? 'total' : undefined,
            smooth: isLine ? 0.2 : undefined,
            areaStyle: chart.type === 'area' ? { opacity: 0.16 } : undefined,
            barMaxWidth: isHoriz ? 26 : 36,
            itemStyle: { color, borderRadius: !isLine && !isStacked ? (isHoriz ? [0, 3, 3, 0] : [3, 3, 0, 0]) : 0 },
            lineStyle: isLine ? { width: 2.5, color } : undefined,
            data: dataFormatted,
            markLine:
              idx === 0 && chart.referenceLine
                ? {
                    symbol: 'none',
                    silent: true,
                    lineStyle: { type: 'dashed', color: palette.muted, width: 1.2 },
                    label: {
                      formatter: chart.referenceLine.label || '',
                      position: isHoriz ? 'end' : chart.referenceLine.value === 0 ? 'insideStartBottom' : 'insideEndTop',
                      color: palette.muted,
                      backgroundColor: 'rgba(255, 255, 255, 0.92)',
                      padding: [2, 5],
                      borderRadius: 3,
                      fontSize: 10,
                      distance: 4,
                    },
                    data: [isHoriz ? { xAxis: chart.referenceLine.value } : { yAxis: chart.referenceLine.value }],
                  }
                : undefined,
          };
          seriesList.push(baseSeries);
        });
      }

      const catSlotWidth = isHoriz
        ? isNarrow
          ? Math.min(110, Math.floor(containerWidth * 0.36))
          : 130
        : isNarrow
          ? Math.max(54, Math.floor((containerWidth - 58) / Math.max(categories.length, 1)) - 10)
          : Math.min(120, Math.floor((containerWidth - 90) / Math.max(categories.length, 1)) - 8);

      const shortenLabel = (text: string, maxChars: number) =>
        text.length > maxChars ? `${text.slice(0, maxChars - 1).trimEnd()}…` : text;

      const categoryAxis: echarts.XAXisComponentOption | echarts.YAXisComponentOption = {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: palette.grid } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.ink,
          fontSize: isNarrow ? 9.5 : 11,
          lineHeight: isNarrow ? 12 : 14,
          interval: 0,
          width: catSlotWidth,
          overflow: isNarrow ? 'break' : 'break',
          formatter: (val: string) =>
            isNarrow ? shortenLabel(val, isHoriz ? 26 : 22) : val,
        },
      };

      const maxVal = allVals.length ? Math.max(...allVals, 0) : 0;
      const minVal = allVals.length ? Math.min(...allVals, 0) : 0;

      const valueAxis: echarts.XAXisComponentOption | echarts.YAXisComponentOption = {
        type: 'value',
        max: !isStacked && !isWaterfall && maxVal > 0 ? niceBound(maxVal, 'up') : undefined,
        min: !isStacked && !isWaterfall && minVal < 0 ? niceBound(minVal, 'down') : undefined,
        splitLine: { lineStyle: { color: palette.grid, type: 'dashed' } },
        axisLabel: {
          color: palette.muted,
          fontSize: isNarrow ? 9.5 : 10.5,
          formatter: (v: number) => formatAxisTick(v, unit, currency),
        },
      };

      option = {
        animation: !isPrintMode,
        color: palette.colors,
        tooltip: {
          trigger: 'axis',
          confine: true,
          extraCssText: tooltipExtraCss,
          axisPointer: { type: isLine ? 'line' : 'shadow' },
          valueFormatter: (v: unknown) => (typeof v === 'number' ? formatTooltipVal(v) : String(v)),
        },
        legend: showLegend
          ? {
              type: isNarrow ? 'scroll' : 'plain',
              top: chart.legend === 'bottom' ? undefined : 2,
              bottom: chart.legend === 'bottom' ? 0 : undefined,
              textStyle: { color: palette.ink, fontSize: isNarrow ? 10 : 11 },
              itemWidth: 11,
              itemHeight: 9,
              itemGap: isNarrow ? 10 : 16,
            }
          : undefined,
        grid: {
          top: showLegend && chart.legend !== 'bottom' ? (isNarrow ? 36 : 42) : 20,
          bottom: showLegend && chart.legend === 'bottom' ? 38 : isNarrow ? 16 : 24,
          left: isNarrow ? 8 : isHoriz ? 140 : 64,
          right: isNarrow ? 12 : 22,
          containLabel: isNarrow || isHoriz,
        },
        xAxis: isHoriz ? (valueAxis as echarts.XAXisComponentOption) : (categoryAxis as echarts.XAXisComponentOption),
        yAxis: isHoriz ? (categoryAxis as echarts.YAXisComponentOption) : (valueAxis as echarts.YAXisComponentOption),
        series: seriesList,
      };
    }

    if (instanceRef.current) {
      instanceRef.current.dispose();
    }
    const inst = echarts.init(el, undefined, { renderer: 'svg' });
    inst.setOption(option);
    instanceRef.current = inst;

    const onResize = () => inst.resize();
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => inst.resize());
      ro.observe(el);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      inst.dispose();
      instanceRef.current = null;
    };
  }, [chart, dataset, theme, currency, unit, isPrintMode, hideCosts, palette, height]);

  if ((hideCosts && chart.visibility === 'cost') || chart.visibility === 'private') {
    return null;
  }

  return (
    <section
      className={`emd-chart-block ${
        chart.orientation === 'landscape' ? 'emd-orientation-landscape' : ''
      }`}
    >
      <div className="emd-block-header">
        <div>
          <h3 className="emd-block-title">{chart.title}</h3>
          {chart.subtitle && <p className="emd-block-subtitle">{chart.subtitle}</p>}
        </div>
      </div>
      <div
        ref={containerRef}
        className="emd-chart-canvas"
        style={{ height: `${height}px` }}
      />
      {chart.source && <div className="emd-chart-source">{t('sourcePrefix', { source: chart.source })}</div>}
    </section>
  );
};
