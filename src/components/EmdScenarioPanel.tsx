import React, { useMemo } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import { computeScenarioAnalysis } from '../core/parser';
import { formatValue } from '../core/format';
import { useI18n } from '../core/i18n';
import type { EmdScenarioDef, ParsedEmdDocument } from '../core/types';

interface Props {
  doc: ParsedEmdDocument;
  scenario: EmdScenarioDef;
  activeParams: Record<string, number>;
  onChangeParam: (key: string, value: number) => void;
  onApplyCase: (overrides: Record<string, number>) => void;
  onResetBase: () => void;
  isPrintMode?: boolean;
}

export const EmdScenarioPanel: React.FC<Props> = ({
  doc,
  scenario,
  activeParams,
  onChangeParam,
  onApplyCase,
  onResetBase,
  isPrintMode = false,
}) => {
  const { t } = useI18n();
  const defaultCurrency = doc.frontmatter.currency || 'MXN';
  const analysis = useMemo(
    () => computeScenarioAnalysis(doc, activeParams),
    [doc, activeParams]
  );

  // Detect which case (if any) currently matches activeParams
  const activeCaseId = useMemo(() => {
    const baseMap: Record<string, number> = {};
    scenario.params.forEach((p) => (baseMap[p.key] = p.value));

    for (const c of scenario.cases ?? []) {
      const expected = { ...baseMap, ...(c.overrides ?? {}) };
      const match = scenario.params.every(
        (p) => Math.abs((activeParams[p.key] ?? p.value) - expected[p.key]) < 1e-9
      );
      if (match) return c.id;
    }
    return 'custom';
  }, [scenario, activeParams]);

  const targetFmt = scenario.target?.format ?? 'currency';
  const targetCurrency = scenario.target?.currency ?? defaultCurrency;
  const maxSwing = useMemo(() => {
    if (!analysis?.sensitivity.length) return 1;
    return Math.max(...analysis.sensitivity.map((s) => Math.abs(s.swing)), 1);
  }, [analysis]);

  return (
    <section className="emd-scenario-block">
      <div className="emd-block-header">
        <div>
          <h3 className="emd-block-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {!isPrintMode && <Sliders size={15} />}
            {scenario.title || t('scenarioDefaultTitle')}
          </h3>
          {scenario.subtitle && <p className="emd-block-subtitle">{scenario.subtitle}</p>}
        </div>

        {!isPrintMode && (
          <div className="emd-case-pills">
            {(scenario.cases ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`emd-btn ${activeCaseId === c.id ? 'emd-btn-primary' : ''}`}
                onClick={() => onApplyCase(c.overrides ?? {})}
              >
                {c.label}
              </button>
            ))}
            {activeCaseId === 'custom' && (
              <span className="emd-brand-badge" style={{ padding: '5px 10px' }}>
                {t('scenarioCustom')}
              </span>
            )}
            <button
              type="button"
              className="emd-btn"
              onClick={onResetBase}
              title={t('scenarioResetTitle')}
            >
              <RotateCcw size={13} />
              {t('scenarioBaseBtn')}
            </button>
          </div>
        )}
      </div>

      {/* Screen: interactive lever sliders (hidden on print via CSS); Print: clean editorial assumptions table */}
      {!isPrintMode && (
        <div className="emd-lever-grid emd-no-print">
          {scenario.params.map((p) => {
            const val = activeParams[p.key] ?? p.value;
            const displayVal = formatValue(val, p.type, {
              currency: p.currency ?? defaultCurrency,
              decimals: p.decimals,
            });
            const minLabel = formatValue(p.min, p.type, {
              currency: p.currency ?? defaultCurrency,
              decimals: p.type === 'percent' ? 1 : 0,
            });
            const maxLabel = formatValue(p.max, p.type, {
              currency: p.currency ?? defaultCurrency,
              decimals: p.type === 'percent' ? 1 : 0,
            });

            return (
              <div key={p.key} className="emd-lever-card">
                <div className="emd-lever-top">
                  <span className="emd-lever-label">{p.label}</span>
                  {p.tag && <span className="emd-lever-tag">{p.tag}</span>}
                </div>
                <div className="emd-lever-val-row">
                  <strong className="emd-lever-val">{displayVal}</strong>
                  {p.unit && <span className="emd-lever-unit">{p.unit}</span>}
                </div>
                <input
                  type="range"
                  className="emd-lever-range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={val}
                  onChange={(e) => onChangeParam(p.key, Number(e.target.value))}
                />
                <div className="emd-lever-bounds">
                  <span>{minLabel}</span>
                  {p.source && <span className="emd-lever-source">{p.source}</span>}
                  <span>{maxLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className={`emd-table-scroll ${isPrintMode ? '' : 'emd-print-only'}`} style={{ marginBottom: 14 }}>
        <table className="emd-table is-compact">
          <thead>
            <tr>
              <th className="col-text">{t('scenarioColParam')}</th>
              <th className="col-num">{t('scenarioColApplied')}</th>
              <th className="col-num">{t('scenarioColRange')}</th>
              <th className="col-text">{t('scenarioColTag')}</th>
              <th className="col-text">{t('scenarioColSource')}</th>
            </tr>
          </thead>
          <tbody>
            {scenario.params.map((p) => {
              const val = activeParams[p.key] ?? p.value;
              return (
                <tr key={p.key}>
                  <td className="col-text">{p.label}</td>
                  <td className="col-num" style={{ fontWeight: 600 }}>
                    {formatValue(val, p.type, {
                      currency: p.currency ?? defaultCurrency,
                      decimals: p.decimals,
                    })}
                  </td>
                  <td className="col-num">
                    {formatValue(p.min, p.type, { currency: p.currency ?? defaultCurrency, decimals: p.type === 'percent' ? 1 : 0 })}
                    {' — '}
                    {formatValue(p.max, p.type, { currency: p.currency ?? defaultCurrency, decimals: p.type === 'percent' ? 1 : 0 })}
                  </td>
                  <td className="col-text">{p.tag || '—'}</td>
                  <td className="col-text">{p.source || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Case comparison + Sensitivity ("¿Cuánto vale cada palanca?") */}
      {analysis && (
        <div className="emd-scenario-analysis">
          {analysis.cases.length > 0 && (
            <div className="emd-scenario-subcard">
              <h4 className="emd-scenario-subtitle">
                {t('scenarioCaseComparison', { target: scenario.target?.label || '' })}
              </h4>
              <div className="emd-table-scroll">
                <table className="emd-table is-compact">
                  <thead>
                    <tr>
                      <th className="col-text">{t('scenarioColCase')}</th>
                      <th className="col-num">{scenario.target?.label}</th>
                      <th className="col-num">{t('scenarioColDeltaBase')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.cases.map((c) => {
                      const isNeg = (c.targetValue ?? 0) < -1e-9;
                      const deltaNeg = (c.deltaVsBase ?? 0) < -1e-9;
                      return (
                        <tr
                          key={c.id}
                          className={activeCaseId === c.id && !isPrintMode ? 'row-subtotal' : ''}
                        >
                          <td className="col-text">{c.label}</td>
                          <td className={`col-num ${isNeg ? 'is-negative' : ''}`}>
                            {formatValue(c.targetValue, targetFmt, { currency: targetCurrency })}
                          </td>
                          <td className={`col-num ${deltaNeg ? 'is-negative' : ''}`}>
                            {c.deltaVsBase === null || Math.abs(c.deltaVsBase) < 1e-6
                              ? 'Base'
                              : `${c.deltaVsBase > 0 ? '+' : ''}${formatValue(c.deltaVsBase, targetFmt, { currency: targetCurrency })}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {analysis.sensitivity.length > 0 && (
            <div className="emd-scenario-subcard">
              <h4 className="emd-scenario-subtitle">
                {t('scenarioSensitivityTitle', { target: scenario.target?.label || '' })}
              </h4>
              <div className="emd-table-scroll">
                <table className="emd-table is-compact">
                  <thead>
                    <tr>
                      <th className="col-text">{t('scenarioColLever')}</th>
                      <th className="col-num">{t('scenarioColAtMin')}</th>
                      <th className="col-num">{t('scenarioColAtMax')}</th>
                      <th className="col-num">{t('scenarioColSwing')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.sensitivity.map((s) => {
                      const pctWidth = Math.max(8, Math.round((Math.abs(s.swing) / maxSwing) * 100));
                      return (
                        <tr key={s.key}>
                          <td className="col-text">
                            <div>{s.label}</div>
                            <div className="emd-tornado-track">
                              <div
                                className={`emd-tornado-bar ${s.swing < 0 ? 'is-neg' : ''}`}
                                style={{ width: `${pctWidth}%` }}
                              />
                            </div>
                          </td>
                          <td className={`col-num ${s.minTarget < -1e-9 ? 'is-negative' : ''}`}>
                            {formatValue(s.minTarget, targetFmt, { currency: targetCurrency })}
                          </td>
                          <td className={`col-num ${s.maxTarget < -1e-9 ? 'is-negative' : ''}`}>
                            {formatValue(s.maxTarget, targetFmt, { currency: targetCurrency })}
                          </td>
                          <td className="col-num" style={{ fontWeight: 700 }}>
                            {formatValue(Math.abs(s.swing), targetFmt, { currency: targetCurrency })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
