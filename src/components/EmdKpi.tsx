import React from 'react';
import type { ComputedDataset, EmdKpiDef } from '../core/types';
import { resolveKpiValue } from '../core/parser';
import { formatValue, isNumericColumnType } from '../core/format';

interface Props {
  kpi: EmdKpiDef;
  datasets: Record<string, ComputedDataset>;
  defaultCurrency?: string;
  hideCosts?: boolean;
}

export const EmdKpi: React.FC<Props> = ({
  kpi,
  datasets,
  defaultCurrency = 'MXN',
  hideCosts = false,
}) => {
  const visibleItems = kpi.items.filter(
    (item) => !(hideCosts && item.visibility === 'cost') && item.visibility !== 'private'
  );

  if (visibleItems.length === 0) return null;

  return (
    <section className="emd-kpi-grid">
      {visibleItems.map((item, idx) => {
        const resolved = resolveKpiValue(item, datasets);
        const val = resolved?.value ?? null;
        const fmt = resolved?.format ?? 'number';
        const isNeg = isNumericColumnType(fmt) && typeof val === 'number' && val < -1e-9;

        const formatted = formatValue(val, fmt, {
          currency: resolved?.currency ?? defaultCurrency,
          decimals: resolved?.decimals,
        });

        const pill = item.badge ?? item.delta;

        return (
          <div key={`${item.label}-${idx}`} className="emd-kpi-card">
            <div className="emd-kpi-label">{item.label}</div>
            <div className={`emd-kpi-value ${isNeg ? 'is-negative' : ''}`}>{formatted}</div>
            {(item.note || pill) && (
              <div className="emd-kpi-footer">
                <span className="emd-kpi-note">{item.note ?? ''}</span>
                {pill && (
                  <span className={`emd-kpi-delta ${pill.sentiment ?? 'neutral'}`}>
                    {pill.value}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
};
