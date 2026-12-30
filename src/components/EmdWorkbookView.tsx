import React, { useMemo, useState } from 'react';
import { FunctionSquare, Table2 } from 'lucide-react';
import type { ComputedDataset, EmdColumnDef, ParsedEmdDocument } from '../core/types';
import { defaultAlign, formatValue, isNumericColumnType } from '../core/format';
import { useI18n } from '../core/i18n';

interface Props {
  doc: ParsedEmdDocument;
  activeParams: Record<string, number>;
  onChangeParam: (key: string, value: number) => void;
  hideCosts?: boolean;
}

function colLetter(idx0: number): string {
  let n = idx0 + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export const EmdWorkbookView: React.FC<Props> = ({
  doc,
  activeParams,
  onChangeParam,
  hideCosts = false,
}) => {
  const { t } = useI18n();
  const datasetList = useMemo(() => Object.values(doc.datasets), [doc.datasets]);
  const hasScenario = Boolean(doc.scenario && doc.scenario.params.length > 0);

  const tabs = useMemo(() => {
    const list: Array<{ id: string; label: string; kind: 'scenario' | 'dataset' }> = [];
    if (hasScenario) {
      list.push({ id: '__supuestos__', label: t('wbAssumptionsTab'), kind: 'scenario' });
    }
    datasetList.forEach((ds) => {
      list.push({ id: ds.id, label: ds.label || ds.id, kind: 'dataset' });
    });
    return list;
  }, [datasetList, hasScenario, t]);

  const [activeTab, setActiveTab] = useState<string>(tabs[0]?.id || '');
  const [selectedCell, setSelectedCell] = useState<{
    coord: string;
    formula: string;
    display: string;
  } | null>(null);

  const currentTabId = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0]?.id || '';
  const activeDataset: ComputedDataset | undefined = doc.datasets[currentTabId];
  const defaultCurrency = doc.frontmatter.currency || 'MXN';

  const visibleCols: EmdColumnDef[] = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.columns.filter(
      (c) => !(hideCosts && c.visibility === 'cost') && c.visibility !== 'private'
    );
  }, [activeDataset, hideCosts]);

  const visibleRows = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.rows.filter(
      (r) => !(hideCosts && r._visibility === 'cost') && r._visibility !== 'private'
    );
  }, [activeDataset, hideCosts]);

  return (
    <div className="emd-workbook">
      <div className="emd-fx-bar">
        <span className="emd-fx-coord">{selectedCell?.coord || 'A1'}</span>
        <span className="emd-fx-icon">
          <FunctionSquare size={14} />
        </span>
        <span className="emd-fx-expr">
          {selectedCell
            ? selectedCell.formula || selectedCell.display
            : t('wbFxPlaceholder')}
        </span>
      </div>

      <div className="emd-workbook-grid-wrap">
        {currentTabId === '__supuestos__' && doc.scenario ? (
          <table className="emd-sheet-table">
            <thead>
              <tr>
                <th className="emd-sheet-rownum">#</th>
                <th className="col-text">{t('wbColParam')}</th>
                <th className="col-num">{t('wbColValue')}</th>
                <th className="col-num">{t('wbColMin')}</th>
                <th className="col-num">{t('wbColMax')}</th>
                <th className="col-text">{t('wbColTag')}</th>
                <th className="col-text">{t('wbColSource')}</th>
              </tr>
            </thead>
            <tbody>
              {doc.scenario.params.map((p, idx) => {
                const val = activeParams[p.key] ?? p.value;
                return (
                  <tr key={p.key}>
                    <td className="emd-sheet-rownum">{idx + 1}</td>
                    <td
                      className="col-text"
                      onClick={() =>
                        setSelectedCell({
                          coord: `A${idx + 1}`,
                          formula: `key: ${p.key}`,
                          display: p.label,
                        })
                      }
                    >
                      {p.label}
                    </td>
                    <td className="col-num emd-sheet-input-cell">
                      <input
                        type="number"
                        className="emd-sheet-num-input"
                        value={val}
                        step={p.step}
                        min={p.min}
                        max={p.max}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) onChangeParam(p.key, n);
                        }}
                        onFocus={() =>
                          setSelectedCell({
                            coord: `B${idx + 1}`,
                            formula: t('wbEditableFormula', { key: p.key, val: p.value }),
                            display: String(val),
                          })
                        }
                      />
                    </td>
                    <td className="col-num">
                      {formatValue(p.min, p.type, { currency: p.currency ?? defaultCurrency })}
                    </td>
                    <td className="col-num">
                      {formatValue(p.max, p.type, { currency: p.currency ?? defaultCurrency })}
                    </td>
                    <td className="col-text">{p.tag || '—'}</td>
                    <td className="col-text">{p.source || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : activeDataset ? (
          <table className="emd-sheet-table">
            <thead>
              <tr>
                <th className="emd-sheet-rownum">#</th>
                {visibleCols.map((col, ci) => {
                  const align = col.align ?? defaultAlign(col.type);
                  return (
                    <th key={col.key} className={align === 'right' ? 'col-num' : 'col-text'}>
                      {colLetter(ci)} · {col.label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, ri) => {
                const rowClass =
                  row._kind === 'total'
                    ? 'row-total'
                    : row._kind === 'subtotal'
                      ? 'row-subtotal'
                      : row._kind === 'metric'
                        ? 'row-metric'
                        : '';
                return (
                  <tr key={row._id || ri} className={rowClass}>
                    <td className="emd-sheet-rownum">{ri + 1}</td>
                    {visibleCols.map((col, ci) => {
                      const raw = row.values[col.key];
                      const effType = row._format && isNumericColumnType(col.type) ? row._format : col.type;
                      const formatted = formatValue(raw, effType, {
                        currency: col.currency ?? defaultCurrency,
                        decimals: row._format === 'percent' ? 2 : col.decimals,
                      });
                      const isNeg = isNumericColumnType(col.type) && typeof raw === 'number' && raw < -1e-9;
                      const align = col.align ?? defaultAlign(col.type);
                      const coord = `${colLetter(ci)}${ri + 1}`;
                      const cellFormula =
                        isNumericColumnType(col.type) && row._rowFormula
                          ? `= ${row._rowFormula}`
                          : isNumericColumnType(col.type) && col.formula
                            ? `= ${col.formula}`
                            : '';

                      return (
                        <td
                          key={col.key}
                          className={`${align === 'right' ? 'col-num' : 'col-text'} ${isNeg ? 'is-negative' : ''} ${
                            selectedCell?.coord === coord ? 'is-selected' : ''
                          }`}
                          onClick={() =>
                            setSelectedCell({
                              coord,
                              formula: cellFormula ? `${cellFormula}   →   ${formatted}` : formatted,
                              display: formatted,
                            })
                          }
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </div>

      <div className="emd-sheet-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`emd-sheet-tab ${t.id === currentTabId ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab(t.id);
              setSelectedCell(null);
            }}
          >
            <Table2 size={13} />
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
};
