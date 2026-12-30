import React, { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { ComputedDataset, ComputedRow, EmdColumnDef, EmdTableDef } from '../core/types';
import { defaultAlign, formatValue, isNumericColumnType } from '../core/format';
import { useI18n } from '../core/i18n';

interface Props {
  table: EmdTableDef;
  dataset: ComputedDataset;
  defaultCurrency?: string;
  hideCosts?: boolean;
}

export const EmdTable: React.FC<Props> = ({
  table,
  dataset,
  defaultCurrency = 'MXN',
  hideCosts = false,
}) => {
  const { t } = useI18n();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const visibleColumns: EmdColumnDef[] = useMemo(() => {
    const requested = table.columns
      ? table.columns
          .map((key) => dataset.columns.find((c) => c.key === key))
          .filter((c): c is EmdColumnDef => Boolean(c))
      : dataset.columns;

    return requested.filter(
      (c) => !(hideCosts && c.visibility === 'cost') && c.visibility !== 'private'
    );
  }, [dataset.columns, table.columns, hideCosts]);

  const rows: ComputedRow[] = useMemo(() => {
    const excluded = new Set(table.excludeKinds ?? []);
    return dataset.rows.filter((r) => {
      if (excluded.has(r._kind)) return false;
      if (hideCosts && r._visibility === 'cost') return false;
      if (r._visibility === 'private') return false;
      return true;
    });
  }, [dataset.rows, table.excludeKinds, hideCosts]);

  const highlightNeg = table.highlightNegative !== false;

  const columns = useMemo<ColumnDef<ComputedRow>[]>(() => {
    return visibleColumns.map((col, colIdx) => {
      const align = col.align ?? defaultAlign(col.type);
      const alignClass =
        align === 'right' ? 'col-num' : align === 'center' ? 'col-center' : 'col-text';

      // Smart column sizing: measure max content length of non-numeric columns
      let colSizingClass = '';
      if (!isNumericColumnType(col.type)) {
        let maxLen = col.label.length;
        for (const r of rows) {
          const v = r.values[col.key];
          if (v !== null && v !== undefined) {
            const len = String(v).length;
            if (len > maxLen) maxLen = len;
          }
        }
        // Short labels (e.g. "Lun 21", dates, codes, short names) stay cleanly on one line
        if (maxLen <= 16) {
          colSizingClass = 'col-nowrap';
        } else if (colIdx === 0) {
          colSizingClass = 'col-label-wide';
        }
      }

      return {
        id: col.key,
        accessorFn: (row) => row.values[col.key],
        header: () => col.label,
        meta: { alignClass: `${alignClass} ${colSizingClass}`.trim(), col },
        cell: (info) => {
          const row = info.row.original;
          if (row._kind === 'section' && isNumericColumnType(col.type)) {
            return '';
          }
          const raw = info.getValue() as string | number | null;
          const effType = row._format && isNumericColumnType(col.type) ? row._format : col.type;
          return formatValue(raw, effType, {
            currency: col.currency ?? defaultCurrency,
            decimals: row._format === 'percent' ? 2 : col.decimals,
          });
        },
      };
    });
  }, [visibleColumns, defaultCurrency]);

  const reactTable = useReactTable({
    data: rows,
    columns,
    state: {
      sorting: table.sortable ? sorting : [],
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: table.sortable ? getSortedRowModel() : undefined,
    getFilteredRowModel: table.searchable ? getFilteredRowModel() : undefined,
  });

  const isWide = visibleColumns.length >= 6 || table.compact;

  return (
    <section
      className={`emd-table-block ${
        table.orientation === 'landscape' ? 'emd-orientation-landscape' : ''
      }`}
    >
      {(table.title || table.searchable) && (
        <div className="emd-block-header">
          <div>
            {table.title && <h3 className="emd-block-title">{table.title}</h3>}
            {table.caption && <p className="emd-block-subtitle">{table.caption}</p>}
          </div>
          {table.searchable && (
            <input
              type="search"
              className="emd-table-search emd-no-print"
              placeholder={t('tableFilterPlaceholder')}
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          )}
        </div>
      )}

      <div className="emd-table-scroll">
        <table className={`emd-table ${isWide ? 'is-compact' : ''}`}>
          <thead>
            {reactTable.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const meta = header.column.columnDef.meta as { alignClass: string };
                  const sortDir = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={`${meta.alignClass} ${table.sortable ? 'is-sortable' : ''}`}
                      onClick={table.sortable ? header.column.getToggleSortingHandler() : undefined}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {table.sortable && sortDir ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {reactTable.getRowModel().rows.map((row) => {
              const kind = row.original._kind;
              const rowClass =
                kind === 'total'
                  ? 'row-total'
                  : kind === 'subtotal'
                    ? 'row-subtotal'
                    : kind === 'section'
                      ? 'row-section'
                      : kind === 'metric'
                        ? 'row-metric'
                        : '';

              return (
                <tr key={row.id} className={rowClass}>
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as {
                      alignClass: string;
                      col: EmdColumnDef;
                    };
                    const val = cell.getValue();
                    const isNeg =
                      highlightNeg &&
                      isNumericColumnType(meta.col.type) &&
                      typeof val === 'number' &&
                      val < -1e-9;

                    return (
                      <td
                        key={cell.id}
                        className={`${meta.alignClass} ${isNeg ? 'is-negative' : ''}`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {table.source && (
        <div className="emd-table-meta">
          <span>{t('sourcePrefix', { source: table.source })}</span>
        </div>
      )}
    </section>
  );
};
