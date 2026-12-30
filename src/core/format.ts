import type { EmdColumnType } from './types';

/**
 * Editorial number/currency formatting following strict layout rules:
 * - Negative money is ALWAYS "-$1,234.56", NEVER "$-1,234.56".
 * - Structurally empty/null cells display "—".
 * - Consistent thousands separators and tabular digits.
 */
export function formatValue(
  value: string | number | null | undefined,
  type: EmdColumnType,
  opts?: { currency?: string; decimals?: number; compact?: boolean }
): string {
  if (value === null || value === undefined || value === '') return '—';
  if (type === 'text' || type === 'date' || type === 'badge') {
    return String(value);
  }

  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);

  // Normalize -0 to 0
  const clean = Math.abs(num) < 1e-9 ? 0 : num;
  const neg = clean < 0;
  const abs = Math.abs(clean);

  if (type === 'currency') {
    const decimals = opts?.decimals ?? 2;
    const formatted = abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const symbol = currencySymbol(opts?.currency);
    return `${neg ? '-' : ''}${symbol}${formatted}`;
  }

  if (type === 'percent') {
    const decimals = opts?.decimals ?? 2;
    const pct = abs * 100;
    const formatted = pct.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${neg ? '-' : ''}${formatted}%`;
  }

  // number
  const decimals = opts?.decimals ?? (Number.isInteger(clean) ? 0 : 2);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${neg ? '-' : ''}${formatted}`;
}

export function formatAxisTick(
  value: number,
  unit: 'currency' | 'percent' | 'number' = 'number',
  currency = 'MXN'
): string {
  const clean = Math.abs(value) < 1e-9 ? 0 : value;
  const neg = clean < 0;
  const abs = Math.abs(clean);
  if (unit === 'percent') {
    return `${neg ? '-' : ''}${(abs * 100).toFixed(0)}%`;
  }
  const sym = unit === 'currency' ? currencySymbol(currency) : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const str = Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1);
    return `${neg ? '-' : ''}${sym}${str}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    const str = Number.isInteger(k) ? k.toFixed(0) : k.toFixed(0);
    return `${neg ? '-' : ''}${sym}${str}k`;
  }
  return `${neg ? '-' : ''}${sym}${abs.toFixed(0)}`;
}

export function currencySymbol(currency?: string): string {
  switch ((currency || 'MXN').toUpperCase()) {
    case 'EUR': return '€';
    case 'GBP': return '£';
    case 'USD':
    case 'MXN':
    default:
      return '$';
  }
}

export function isNumericColumnType(type: EmdColumnType): boolean {
  return type === 'currency' || type === 'number' || type === 'percent';
}

export function defaultAlign(type: EmdColumnType): 'left' | 'right' {
  return isNumericColumnType(type) ? 'right' : 'left';
}
