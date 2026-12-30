import React, { createContext, useContext } from 'react';
import { getAndroidBridge } from './android-bridge';

export type EmdLocale = 'en' | 'es';
export type EmdLangPref = 'auto' | EmdLocale;

const LANG_PREF_KEY = 'emd_lang_pref_v1';

const MESSAGES = {
  en: {
    appTitle: 'EMD Viewer — Enhanced Markdown Document',
    defaultDocName: 'document.emd',
    defaultReportBase: 'report',
    openMd: 'Open file',
    openOrSwitchAria: 'Open or switch document',
    viewModeAria: 'View mode',
    tabArticle: 'Article',
    tabReport: 'Report',
    tabSlides: 'Slides',
    tabSheets: 'Sheets',
    tabSource: 'Source',
    themeAria: 'Visual theme',
    visualView: 'Visual view',
    sourceCode: 'Source code',
    hideCostsActive: 'No costs',
    showCostsLabel: 'With costs',
    excelBtn: 'Excel',
    printPdfBtn: 'Print / PDF',
    pdfDeckBtn: 'PDF 16:9',
    actionsAria: 'Actions',
    linesCount: '{n} lines',
    copied: 'Copied',
    copy: 'Copy',
    close: 'Close',
    emptyDesc:
      'Open any .emd report or conventional .md Markdown article from your device, or share it from any app.',
    openMdFileBtn: 'Open .emd / .md file',
    docOptionsTitle: 'Document options',
    actionPrintTitle: 'Print / Save PDF',
    actionPrintSub: 'Clean editorial layout (portrait & landscape)',
    actionShareMdTitle: 'Share source file (.emd / .md)',
    actionShareMdSub: 'Send the original file via messaging or email',
    actionShareXlsxTitle: 'Share as Excel (.xlsx)',
    actionShareXlsxSub: 'Separate sheets with live formulas',
    actionBackToVisual: 'Return to visual view',
    actionViewSourceTitle: 'View source code',
    actionViewSourceSub: 'Inspect or copy the raw document text',
    actionHideCostsActiveTitle: 'No-cost mode (active)',
    actionHideCostsTitle: 'Hide costs',
    actionHideCostsSub: 'Hides prices and totals while keeping schedules and benefits',
    sectionTheme: 'Visual theme',
    sectionReadingSize: 'Reading size',
    sizeCompact: 'Compact',
    sizeNormal: 'Normal',
    sizeLarge: 'Large',
    sectionLanguage: 'Language',
    langAuto: 'Auto',
    langEn: 'English',
    langEs: 'Español',
    documentsTitle: 'Documents',
    openFromDevice: 'Open .emd / .md from device',
    recentsOffline: 'Recent (offline)',
    localServerFiles: 'Local server files',
    toastOpened: 'Opened: {name}',
    toastTheme: 'Theme: {label}',
    toastTextScale: 'Text {n}%',
    toastLanguage: 'Language: {label}',
    toastResetBase: 'Scenario reset to Base',
    toastCopied: 'Source copied',
    toastCopyFailed: 'Could not copy to clipboard',
    toastMdDownloaded: 'Source file downloaded',
    toastSharingExcel: 'Sharing Excel...',
    toastExcelDownloaded: 'Excel .xlsx downloaded',
    toastGeneratingDeckPdf: 'Generating 16:9 PDF...',
    toastGeneratingPdf: 'Generating editorial PDF...',
    toastPdfGenerated: 'PDF generated',
    toastHideCostsOn: 'Costs hidden',
    toastHideCostsOff: 'Showing costs',
    // Document View
    validationBanner: 'EMD Validation — {n} error(s) detected:',
    plainMdKicker: 'Conventional Markdown article',
    plainMdBadge: 'Standard MD',
    profileBrief: 'Executive Brief',
    profileWorkbook: 'Financial Model',
    profileDeck: 'Executive Presentation',
    profileReport: 'Executive Report',
    metaPeriod: 'Period:',
    metaDate: 'Date:',
    metaCurrency: 'Currency:',
    metaAuthor: 'Author:',
    metaSource: 'Source:',
    // Scenario Panel
    scenarioDefaultTitle: 'Assumptions & Scenarios',
    scenarioCustom: 'Custom',
    scenarioResetTitle: 'Reset to base values',
    scenarioBaseBtn: 'Base',
    scenarioColParam: 'Parameter',
    scenarioColApplied: 'Applied value',
    scenarioColRange: 'Range (min – max)',
    scenarioColTag: 'Tag',
    scenarioColSource: 'Source',
    scenarioCaseComparison: 'Case comparison — {target}',
    scenarioColCase: 'Scenario',
    scenarioColDeltaBase: 'Delta vs Base',
    scenarioSensitivityTitle: 'How much is each lever worth? (impact on {target}, min → max)',
    scenarioColLever: 'Lever',
    scenarioColAtMin: 'At min',
    scenarioColAtMax: 'At max',
    scenarioColSwing: 'Total swing',
    // Deck View
    deckAutoDatePrefix: 'Date: {date}',
    deckAutoKpiTitle: 'Key indicators',
    deckAutoTableTitle: 'Data table',
    deckDefaultKicker: 'Executive Presentation',
    deckSectionKicker: 'Section',
    deckClosingKicker: 'Next steps',
    deckPrevAria: 'Previous slide',
    deckNextAria: 'Next slide',
    deckExitFsAria: 'Exit fullscreen',
    deckExitFsBtn: 'Exit',
    deckPrevBtn: 'Previous',
    deckNextBtn: 'Next',
    deckNotesBtn: 'Notes',
    deckFullscreenBtn: 'Fullscreen',
    deckPresenterNotes: 'Speaker notes:',
    // Workbook View
    wbAssumptionsTab: 'Assumptions',
    wbFxPlaceholder: 'Click any cell to inspect its formula or exact value',
    wbColParam: 'A · Parameter',
    wbColValue: 'B · Value (editable)',
    wbColMin: 'C · Min',
    wbColMax: 'D · Max',
    wbColTag: 'E · Tag',
    wbColSource: 'F · Source',
    wbEditableFormula: 'Editable parameter ({key}) · base={val}',
    // Table / Chart / Callout
    tableFilterPlaceholder: 'Filter rows...',
    sourcePrefix: 'Source: {source}',
    calloutInsight: 'Insight',
    calloutAssumption: 'Assumption',
    calloutRisk: 'Risk',
    calloutSource: 'Source & Methodology',
    calloutDecision: 'Control / Decision',
  },
  es: {
    appTitle: 'EMD Viewer — Visor de Documentos Markdown',
    defaultDocName: 'documento.emd',
    defaultReportBase: 'reporte',
    openMd: 'Abrir archivo',
    openOrSwitchAria: 'Abrir o cambiar documento',
    viewModeAria: 'Modo de vista',
    tabArticle: 'Artículo',
    tabReport: 'Reporte',
    tabSlides: 'Slides',
    tabSheets: 'Hojas',
    tabSource: 'Código',
    themeAria: 'Tema visual',
    visualView: 'Vista visual',
    sourceCode: 'Código fuente',
    hideCostsActive: 'Sin costos',
    showCostsLabel: 'Con costos',
    excelBtn: 'Excel',
    printPdfBtn: 'Imprimir / PDF',
    pdfDeckBtn: 'PDF 16:9',
    actionsAria: 'Acciones',
    linesCount: '{n} líneas',
    copied: 'Copiado',
    copy: 'Copiar',
    close: 'Cerrar',
    emptyDesc:
      'Abre cualquier reporte .emd o artículo Markdown .md convencional desde tu dispositivo, o compártelo desde cualquier app.',
    openMdFileBtn: 'Abrir archivo .emd / .md',
    docOptionsTitle: 'Opciones del documento',
    actionPrintTitle: 'Imprimir / Guardar PDF',
    actionPrintSub: 'Formato editorial limpio (vertical y horizontal)',
    actionShareMdTitle: 'Compartir archivo fuente (.emd / .md)',
    actionShareMdSub: 'Envía el archivo original por mensajería o correo',
    actionShareXlsxTitle: 'Compartir como Excel (.xlsx)',
    actionShareXlsxSub: 'Con hojas separadas y fórmulas vivas',
    actionBackToVisual: 'Volver a vista visual',
    actionViewSourceTitle: 'Ver código fuente',
    actionViewSourceSub: 'Inspecciona o copia el texto original del documento',
    actionHideCostsActiveTitle: 'Modo Sin costos (activo)',
    actionHideCostsTitle: 'Ocultar costos',
    actionHideCostsSub: 'Quita tarifas y totales manteniendo horarios y beneficios',
    sectionTheme: 'Tema visual',
    sectionReadingSize: 'Tamaño de lectura',
    sizeCompact: 'Compacto',
    sizeNormal: 'Normal',
    sizeLarge: 'Grande',
    sectionLanguage: 'Idioma',
    langAuto: 'Auto',
    langEn: 'English',
    langEs: 'Español',
    documentsTitle: 'Documentos',
    openFromDevice: 'Abrir .emd / .md del dispositivo',
    recentsOffline: 'Recientes (sin conexión)',
    localServerFiles: 'Archivos locales del servidor',
    toastOpened: 'Abierto: {name}',
    toastTheme: 'Tema: {label}',
    toastTextScale: 'Texto {n}%',
    toastLanguage: 'Idioma: {label}',
    toastResetBase: 'Escenario restablecido a Base',
    toastCopied: 'Código copiado',
    toastCopyFailed: 'No se pudo copiar al portapapeles',
    toastMdDownloaded: 'Archivo fuente descargado',
    toastSharingExcel: 'Compartiendo Excel...',
    toastExcelDownloaded: 'Excel .xlsx descargado',
    toastGeneratingDeckPdf: 'Generando PDF 16:9...',
    toastGeneratingPdf: 'Generando PDF editorial...',
    toastPdfGenerated: 'PDF generado',
    toastHideCostsOn: 'Costos ocultos',
    toastHideCostsOff: 'Mostrando costos',
    // Document View
    validationBanner: 'Validación EMD — {n} error(es) detectado(s):',
    plainMdKicker: 'Artículo Markdown convencional',
    plainMdBadge: 'MD estándar',
    profileBrief: 'Resumen Ejecutivo',
    profileWorkbook: 'Modelo Financiero',
    profileDeck: 'Presentación Ejecutiva',
    profileReport: 'Reporte Ejecutivo',
    metaPeriod: 'Periodo:',
    metaDate: 'Corte:',
    metaCurrency: 'Moneda:',
    metaAuthor: 'Autor:',
    metaSource: 'Fuente:',
    // Scenario Panel
    scenarioDefaultTitle: 'Supuestos y Escenarios',
    scenarioCustom: 'Personalizado',
    scenarioResetTitle: 'Restablecer valores base',
    scenarioBaseBtn: 'Base',
    scenarioColParam: 'Parámetro',
    scenarioColApplied: 'Valor aplicado',
    scenarioColRange: 'Rango (mín – máx)',
    scenarioColTag: 'Etiqueta',
    scenarioColSource: 'Fuente',
    scenarioCaseComparison: 'Comparativo de casos — {target}',
    scenarioColCase: 'Escenario',
    scenarioColDeltaBase: 'Delta vs Base',
    scenarioSensitivityTitle: '¿Cuánto vale cada palanca? (impacto en {target}, mín → máx)',
    scenarioColLever: 'Palanca',
    scenarioColAtMin: 'En mínimo',
    scenarioColAtMax: 'En máximo',
    scenarioColSwing: 'Amplitud total',
    // Deck View
    deckAutoDatePrefix: 'Corte: {date}',
    deckAutoKpiTitle: 'Indicadores clave',
    deckAutoTableTitle: 'Tabla de datos',
    deckDefaultKicker: 'Presentación Ejecutiva',
    deckSectionKicker: 'Sección',
    deckClosingKicker: 'Siguientes pasos',
    deckPrevAria: 'Lámina anterior',
    deckNextAria: 'Siguiente lámina',
    deckExitFsAria: 'Salir de pantalla completa',
    deckExitFsBtn: 'Salir',
    deckPrevBtn: 'Anterior',
    deckNextBtn: 'Siguiente',
    deckNotesBtn: 'Notas',
    deckFullscreenBtn: 'Pantalla completa',
    deckPresenterNotes: 'Notas del ponente:',
    // Workbook View
    wbAssumptionsTab: 'Supuestos',
    wbFxPlaceholder: 'Haz clic en cualquier celda para inspeccionar su fórmula o valor exacto',
    wbColParam: 'A · Parámetro',
    wbColValue: 'B · Valor (editable)',
    wbColMin: 'C · Mínimo',
    wbColMax: 'D · Máximo',
    wbColTag: 'E · Etiqueta',
    wbColSource: 'F · Fuente',
    wbEditableFormula: 'Parámetro editable ({key}) · base={val}',
    // Table / Chart / Callout
    tableFilterPlaceholder: 'Filtrar filas...',
    sourcePrefix: 'Fuente: {source}',
    calloutInsight: 'Hallazgo',
    calloutAssumption: 'Supuesto',
    calloutRisk: 'Riesgo',
    calloutSource: 'Fuente y Metodología',
    calloutDecision: 'Control / Decisión',
  },
} as const;

export type I18nKey = keyof typeof MESSAGES.en;

export function detectDeviceLocale(): EmdLocale {
  try {
    const androidTag = getAndroidBridge()?.getDeviceLocale?.();
    if (androidTag && typeof androidTag === 'string') {
      return androidTag.toLowerCase().startsWith('es') ? 'es' : 'en';
    }
  } catch {
    // ignore bridge read errors
  }

  if (typeof navigator !== 'undefined') {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const lang of candidates) {
      if (!lang) continue;
      const lower = lang.toLowerCase();
      if (lower.startsWith('es')) return 'es';
      if (lower.startsWith('en')) return 'en';
    }
  }
  return 'en';
}

export function loadSavedLangPref(): EmdLangPref {
  try {
    const raw = localStorage.getItem(LANG_PREF_KEY);
    if (raw === 'en' || raw === 'es' || raw === 'auto') return raw;
  } catch {
    // ignore
  }
  return 'auto';
}

export function saveLangPref(pref: EmdLangPref): void {
  try {
    localStorage.setItem(LANG_PREF_KEY, pref);
  } catch {
    // ignore
  }
}

export function resolveLocale(pref: EmdLangPref, queryLang?: string | null): EmdLocale {
  if (queryLang) {
    const q = queryLang.toLowerCase();
    if (q.startsWith('es')) return 'es';
    if (q.startsWith('en')) return 'en';
  }
  if (pref === 'en' || pref === 'es') return pref;
  return detectDeviceLocale();
}

export function translate(
  locale: EmdLocale,
  key: I18nKey,
  vars?: Record<string, string | number>
): string {
  const dict = MESSAGES[locale] ?? MESSAGES.en;
  let template: string = dict[key] ?? MESSAGES.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return template;
}

export interface I18nContextValue {
  locale: EmdLocale;
  pref: EmdLangPref;
  setLangPref: (next: EmdLangPref) => void;
  t: (key: I18nKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  pref: 'auto',
  setLangPref: () => {},
  t: (key, vars) => translate('en', key, vars),
});

export const I18nProvider: React.FC<{
  value: I18nContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => React.createElement(I18nContext.Provider, { value }, children);

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
