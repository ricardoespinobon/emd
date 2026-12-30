import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  MoreVertical,
  Palette,
  Presentation,
  Printer,
  Share2,
  Table2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { parseEmdDocument } from './core/parser';
import { buildWorkbookBuffer } from './core/export-xlsx';
import {
  getAndroidBridge,
  loadFontScale,
  loadRecents,
  loadSavedTheme,
  saveFontScale,
  savePreferredTheme,
  saveRecentDoc,
  uint8ToBase64,
  type RecentDocEntry,
} from './core/android-bridge';
import type { EmdThemeId, EmdViewMode, ParsedEmdDocument } from './core/types';
import {
  I18nProvider,
  loadSavedLangPref,
  resolveLocale,
  saveLangPref,
  translate,
  type EmdLangPref,
  type I18nKey,
} from './core/i18n';
import { EmdDocumentView } from './components/EmdDocumentView';
import { EmdDeckView } from './components/EmdDeckView';
import { EmdWorkbookView } from './components/EmdWorkbookView';

const THEMES: Array<{ id: EmdThemeId; label: string; primary: string; accent: string }> = [
  { id: 'quiet-luxury', label: 'Quiet Luxury', primary: '#1F3A4D', accent: '#B9975B' },
  { id: 'executive-slate', label: 'Executive Slate', primary: '#1E293B', accent: '#2563EB' },
  { id: 'editorial-warm', label: 'Editorial Warm', primary: '#2D241E', accent: '#A65D3B' },
];

function docHasCostFields(doc: ParsedEmdDocument | null): boolean {
  if (!doc) return false;
  for (const ds of Object.values(doc.datasets)) {
    if (ds.columns.some((c) => c.visibility === 'cost')) return true;
    if (ds.rows.some((r) => r._visibility === 'cost')) return true;
  }
  for (const b of doc.blocks) {
    if (b.kind === 'kpi' && b.data.items.some((i) => i.visibility === 'cost')) return true;
    if ((b.kind === 'chart' || b.kind === 'table' || b.kind === 'callout') && b.data.visibility === 'cost') {
      return true;
    }
  }
  return false;
}

export const App: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const isPrintMode = params.get('print') === '1';
  const initialThemeParam = params.get('theme') as EmdThemeId | null;
  const initialModeParam = params.get('mode') as EmdViewMode | null;
  const initialHideCosts = params.get('hideCosts') === '1';
  const initialLangParam = params.get('lang');
  const initialFile = params.get('file');
  const android = useMemo(() => getAndroidBridge(), []);

  const [langPref, setLangPrefState] = useState<EmdLangPref>(() => loadSavedLangPref());
  const [userChangedLang, setUserChangedLang] = useState(false);
  const locale = useMemo(
    () => resolveLocale(langPref, userChangedLang ? null : initialLangParam),
    [langPref, initialLangParam, userChangedLang]
  );
  const t = useCallback(
    (key: I18nKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );

  const [rawMd, setRawMd] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [availableFiles, setAvailableFiles] = useState<string[]>([]);
  const [recents, setRecents] = useState<RecentDocEntry[]>(() => loadRecents());
  const [theme, setTheme] = useState<EmdThemeId>(
    () => initialThemeParam || (loadSavedTheme() as EmdThemeId) || 'quiet-luxury'
  );
  const [fontScale, setFontScale] = useState<number>(() => loadFontScale());
  const [viewMode, setViewMode] = useState<EmdViewMode>(initialModeParam || 'report');
  const [showSource, setShowSource] = useState<boolean>(false);
  const [copiedSource, setCopiedSource] = useState<boolean>(false);
  const [hideCosts, setHideCosts] = useState<boolean>(initialHideCosts);
  const [paramOverrides, setParamOverrides] = useState<Record<string, number>>({});
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [filesSheetOpen, setFilesSheetOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback(
    (msg: string) => {
      android?.hapticTick();
      setToastMsg(msg);
      window.setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2400);
    },
    [android]
  );

  const loadMarkdownContent = useCallback(
    (name: string, content: string, persistRecent = true) => {
      setRawMd(content);
      setFileName(name);
      setParamOverrides({});
      setHideCosts(false);
      setShowSource(false);
      if (persistRecent && content.trim()) {
        const parsed = parseEmdDocument(content, undefined, { fileName: name });
        const updated = saveRecentDoc({
          name,
          title: parsed.frontmatter.title || name,
          savedAt: new Date().toISOString().slice(0, 10),
          markdown: content,
        });
        setRecents(updated);
      }
    },
    []
  );

  const loadServerFile = useCallback(
    async (name: string) => {
      const res = await fetch(`/api/file?name=${encodeURIComponent(name)}`);
      if (!res.ok) return;
      const text = await res.text();
      loadMarkdownContent(name, text, false);
    },
    [loadMarkdownContent]
  );

  // Expose native Android loader hook (ACTION_VIEW / ACTION_SEND / SAF file picker)
  useEffect(() => {
    const win = window as unknown as {
      __emdLoadDocument?: (name: string, content: string) => void;
    };
    win.__emdLoadDocument = (name: string, content: string) => {
      const safeName = name || t('defaultDocName');
      loadMarkdownContent(safeName, content, true);
      setFilesSheetOpen(false);
      setMenuOpen(false);
      showToast(t('toastOpened', { name: safeName }));
    };
    return () => {
      delete win.__emdLoadDocument;
    };
  }, [loadMarkdownContent, showToast, t]);

  useEffect(() => {
    const win = window as unknown as {
      __EMD_SOURCE__?: string;
      __EMD_PARAMS__?: Record<string, number>;
      __EMD_INITIAL_DOC__?: { name: string; content: string };
    };
    if (win.__EMD_PARAMS__) {
      setParamOverrides(win.__EMD_PARAMS__);
    }
    if (win.__EMD_INITIAL_DOC__?.content) {
      loadMarkdownContent(win.__EMD_INITIAL_DOC__.name, win.__EMD_INITIAL_DOC__.content, true);
      return;
    }
    if (win.__EMD_SOURCE__) {
      setRawMd(win.__EMD_SOURCE__);
      setFileName('report.emd');
      return;
    }

    // Android APK: zero bundled reports; restore last opened recent if user already opened one
    if (android) {
      const savedRecents = loadRecents();
      if (savedRecents.length > 0) {
        loadMarkdownContent(savedRecents[0].name, savedRecents[0].markdown, false);
      }
      return;
    }

    // Desktop local server mode
    fetch('/api/files')
      .then((r) => (r.ok ? r.json() : { files: [] }))
      .then((data: { files: string[] }) => {
        setAvailableFiles(data.files || []);
        const target = initialFile || data.files?.[0];
        if (target) {
          loadServerFile(target);
        }
      })
      .catch(() => {
        // Standalone offline mode without API server
      });
  }, [android, initialFile, loadServerFile, loadMarkdownContent]);

  const doc = useMemo(() => {
    if (!rawMd) return null;
    return parseEmdDocument(rawMd, paramOverrides, { fileName });
  }, [rawMd, paramOverrides, fileName]);

  const hasCosts = useMemo(() => docHasCostFields(doc), [doc]);
  const hasDatasets = useMemo(
    () => Boolean(doc && (Object.keys(doc.datasets).length > 0 || doc.scenario)),
    [doc]
  );

  useEffect(() => {
    if (doc?.frontmatter.theme && !initialThemeParam && !loadSavedTheme() && !doc.isPlainMarkdown) {
      setTheme(doc.frontmatter.theme);
    }
    if (!initialModeParam && doc) {
      if (doc.isPlainMarkdown) setViewMode('report');
      else if (doc.frontmatter.profile === 'deck') setViewMode('deck');
      else if (doc.frontmatter.profile === 'workbook') setViewMode('workbook');
      else setViewMode('report');
    }
  }, [doc?.frontmatter.theme, doc?.frontmatter.profile, doc?.isPlainMarkdown, initialThemeParam, initialModeParam]);

  useEffect(() => {
    if (!hasDatasets && viewMode === 'workbook') {
      setViewMode('report');
    }
  }, [hasDatasets, viewMode]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('appTitle');
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-view-mode', viewMode);
    document.documentElement.style.setProperty('--emd-scale', `${fontScale}%`);
    if (android) {
      document.documentElement.setAttribute('data-android', '1');
    } else {
      document.documentElement.removeAttribute('data-android');
    }
  }, [theme, viewMode, fontScale, android, locale, t]);

  const handleSelectLangPref = useCallback(
    (next: EmdLangPref) => {
      setUserChangedLang(true);
      setLangPrefState(next);
      saveLangPref(next);
      const nextLocale = resolveLocale(next, null);
      const label =
        next === 'auto'
          ? `${translate(nextLocale, 'langAuto')} (${nextLocale.toUpperCase()})`
          : next === 'es'
            ? 'Español'
            : 'English';
      showToast(translate(nextLocale, 'toastLanguage', { label }));
    },
    [showToast]
  );

  const i18nValue = useMemo(
    () => ({ locale, pref: langPref, setLangPref: handleSelectLangPref, t }),
    [locale, langPref, handleSelectLangPref, t]
  );

  const handleSelectTheme = (next: EmdThemeId) => {
    setTheme(next);
    savePreferredTheme(next);
    const label = THEMES.find((item) => item.id === next)?.label || next;
    showToast(t('toastTheme', { label }));
  };

  const handleSelectScale = (next: number) => {
    setFontScale(next);
    saveFontScale(next);
    showToast(t('toastTextScale', { n: next }));
  };

  const handleChangeParam = useCallback((key: string, value: number) => {
    setParamOverrides((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleApplyCase = useCallback(
    (overrides: Record<string, number>) => {
      setParamOverrides({ ...overrides });
      android?.hapticTick();
    },
    [android]
  );

  const handleResetBase = useCallback(() => {
    setParamOverrides({});
    showToast(t('toastResetBase'));
  }, [showToast, t]);

  const handleOpenFileClick = () => {
    if (android) {
      setFilesSheetOpen(false);
      android.openFilePicker();
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      loadMarkdownContent(file.name, String(reader.result || ''), true);
      setFilesSheetOpen(false);
      showToast(t('toastOpened', { name: file.name }));
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleCopySource = async () => {
    if (!rawMd) return;
    try {
      await navigator.clipboard.writeText(rawMd);
      setCopiedSource(true);
      showToast(t('toastCopied'));
      window.setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      showToast(t('toastCopyFailed'));
    }
  };

  const handleShareMarkdown = async () => {
    if (!rawMd) return;
    setMenuOpen(false);
    const defaultExt = doc?.isPlainMarkdown ? '.md' : '.emd';
    const name = /\.(emd|md|markdown)$/i.test(fileName)
      ? fileName
      : `${fileName || t('defaultReportBase')}${defaultExt}`;
    if (android) {
      android.hapticTick();
      android.shareTextFile(name, rawMd, 'text/markdown');
      return;
    }
    if (navigator.share) {
      try {
        const f = new File([rawMd], name, { type: 'text/markdown' });
        await navigator.share({ title: doc?.frontmatter.title || name, files: [f] });
        return;
      } catch {
        // user cancelled
      }
    }
    const blob = new Blob([rawMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toastMdDownloaded'));
  };

  const handleExportXlsx = async (shareOnAndroid = false) => {
    if (!doc || !hasDatasets) return;
    setMenuOpen(false);
    const bytes = await buildWorkbookBuffer(doc, { hideCosts, locale });
    const base = (fileName || t('defaultReportBase')).replace(/\.(emd|md|markdown)$/i, '');
    const suffix = hideCosts ? (locale === 'es' ? '_sin_costos' : '_no_costs') : '';
    const outName = `${base}${suffix}.xlsx`;

    if (android) {
      android.hapticTick();
      android.shareBase64File(
        outName,
        uint8ToBase64(bytes),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      if (shareOnAndroid) showToast(t('toastSharingExcel'));
      return;
    }

    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toastExcelDownloaded'));
  };

  const handleExportPdf = async () => {
    if (!rawMd) return;
    setMenuOpen(false);

    if (android) {
      android.hapticTick();
      const title = doc?.frontmatter.title || fileName || t('appTitle');
      if (showSource || viewMode === 'workbook') {
        setShowSource(false);
        setViewMode('report');
        window.setTimeout(() => android.printDocument(title), 250);
      } else {
        android.printDocument(title);
      }
      return;
    }

    setExportingPdf(true);
    const pdfMode = viewMode === 'deck' ? 'deck' : 'report';
    showToast(pdfMode === 'deck' ? t('toastGeneratingDeckPdf') : t('toastGeneratingPdf'));
    try {
      const res = await fetch('/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markdown: rawMd,
          theme,
          hideCosts,
          mode: pdfMode,
          paramOverrides,
          fileName,
          lang: locale,
        }),
      });
      if (!res.ok) throw new Error('fallback');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const base = (fileName || t('defaultReportBase')).replace(/\.(emd|md|markdown)$/i, '');
      const costSuffix = hideCosts ? (locale === 'es' ? '_sin_costos' : '_no_costs') : '';
      a.download = `${base}_${theme}${pdfMode === 'deck' ? '_slides' : ''}${costSuffix}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(t('toastPdfGenerated'));
    } catch {
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  if (isPrintMode) {
    if (viewMode === 'deck') {
      return (
        <I18nProvider value={i18nValue}>
          <div className="emd-shell emd-shell-deck-print" data-theme={theme}>
            {doc ? <EmdDeckView doc={doc} theme={theme} hideCosts={hideCosts} isPrintMode={true} /> : null}
          </div>
        </I18nProvider>
      );
    }
    return (
      <I18nProvider value={i18nValue}>
        <div className="emd-shell" data-theme={theme}>
          <main className="emd-stage">
            {doc ? (
              <EmdDocumentView
                doc={doc}
                theme={theme}
                activeParams={doc.activeParams}
                onChangeParam={handleChangeParam}
                onApplyCase={handleApplyCase}
                onResetBase={handleResetBase}
                hideCosts={hideCosts}
                isPrintMode={true}
              />
            ) : null}
          </main>
        </div>
      </I18nProvider>
    );
  }

  return (
    <I18nProvider value={i18nValue}>
      <div
        className="emd-shell"
        data-theme={theme}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file && /\.(emd|md|markdown)$/i.test(file.name)) {
            handleFileUpload(file);
          }
        }}
      >
        <header className="emd-toolbar emd-no-print">
          <div className="emd-toolbar-left">
            <div className="emd-brand emd-desktop-only">
              <FileText size={16} />
              <span>EMD</span>
            </div>

            <button
              type="button"
              className="emd-btn emd-mobile-file-btn"
              onClick={() => setFilesSheetOpen(true)}
              aria-label={t('openOrSwitchAria')}
            >
              <FolderOpen size={15} />
              <span className="emd-file-label">{fileName || t('openMd')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".emd,.md,.markdown,text/markdown,text/plain"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
              }}
            />

            {doc && (
              <div className="emd-view-switcher" role="tablist" aria-label={t('viewModeAria')}>
                <button
                  type="button"
                  className={`emd-view-tab ${!showSource && viewMode === 'report' ? 'is-active' : ''}`}
                  onClick={() => {
                    setShowSource(false);
                    setViewMode('report');
                  }}
                >
                  <BookOpen size={13} /> <span>{doc.isPlainMarkdown ? t('tabArticle') : t('tabReport')}</span>
                </button>
                {!doc.isPlainMarkdown && (
                  <button
                    type="button"
                    className={`emd-view-tab ${!showSource && viewMode === 'deck' ? 'is-active' : ''}`}
                    onClick={() => {
                      setShowSource(false);
                      setViewMode('deck');
                    }}
                  >
                    <Presentation size={13} /> <span>{t('tabSlides')}</span>
                  </button>
                )}
                {hasDatasets && (
                  <button
                    type="button"
                    className={`emd-view-tab ${!showSource && viewMode === 'workbook' ? 'is-active' : ''}`}
                    onClick={() => {
                      setShowSource(false);
                      setViewMode('workbook');
                    }}
                  >
                    <Table2 size={13} /> <span>{t('tabSheets')}</span>
                  </button>
                )}
                {doc.isPlainMarkdown && (
                  <button
                    type="button"
                    className={`emd-view-tab ${showSource ? 'is-active' : ''}`}
                    onClick={() => setShowSource((v) => !v)}
                  >
                    <Code2 size={13} /> <span>{t('tabSource')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Desktop controls */}
          <div className="emd-toolbar-right emd-desktop-only">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Palette size={14} style={{ color: 'var(--emd-ink-muted)' }} />
              <select
                className="emd-select"
                value={theme}
                onChange={(e) => handleSelectTheme(e.target.value as EmdThemeId)}
                aria-label={t('themeAria')}
              >
                {THEMES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Globe size={14} style={{ color: 'var(--emd-ink-muted)' }} />
              <select
                className="emd-select"
                value={langPref}
                onChange={(e) => handleSelectLangPref(e.target.value as EmdLangPref)}
                aria-label={t('sectionLanguage')}
              >
                <option value="auto">{t('langAuto')}</option>
                <option value="en">{t('langEn')}</option>
                <option value="es">{t('langEs')}</option>
              </select>
            </label>

            {doc && (
              <button
                type="button"
                className={`emd-btn ${showSource ? 'emd-btn-active' : ''}`}
                onClick={() => setShowSource((v) => !v)}
              >
                <Code2 size={14} />
                {showSource ? t('visualView') : t('sourceCode')}
              </button>
            )}

            {hasCosts && (
              <button
                type="button"
                className={`emd-btn ${hideCosts ? 'emd-btn-active' : ''}`}
                onClick={() => {
                  setHideCosts((v) => !v);
                  showToast(!hideCosts ? t('toastHideCostsOn') : t('toastHideCostsOff'));
                }}
              >
                {hideCosts ? <EyeOff size={14} /> : <Eye size={14} />}
                {hideCosts ? t('hideCostsActive') : t('showCostsLabel')}
              </button>
            )}

            {hasDatasets && (
              <button type="button" className="emd-btn" onClick={() => handleExportXlsx(false)} disabled={!doc}>
                <FileSpreadsheet size={14} />
                {t('excelBtn')}
              </button>
            )}

            <button
              type="button"
              className="emd-btn emd-btn-primary"
              onClick={handleExportPdf}
              disabled={!doc || exportingPdf}
            >
              <Download size={14} />
              {exportingPdf ? 'PDF...' : viewMode === 'deck' ? t('pdfDeckBtn') : t('printPdfBtn')}
            </button>
          </div>

          {/* Mobile minimal menu button */}
          <button
            type="button"
            className="emd-btn emd-mobile-only emd-icon-btn"
            onClick={() => setMenuOpen(true)}
            aria-label={t('actionsAria')}
          >
            <MoreVertical size={18} />
          </button>
        </header>

        <main className={viewMode === 'deck' && !showSource ? 'emd-stage-wide' : 'emd-stage'}>
          {doc ? (
            showSource ? (
              <section className="emd-source-card">
                <div className="emd-source-bar">
                  <div className="emd-source-meta">
                    <Code2 size={15} />
                    <strong>{fileName || t('defaultDocName')}</strong>
                    <span>({t('linesCount', { n: rawMd.split('\n').length })})</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="emd-btn" onClick={handleCopySource}>
                      {copiedSource ? <Check size={14} /> : <Copy size={14} />}
                      {copiedSource ? t('copied') : t('copy')}
                    </button>
                    <button
                      type="button"
                      className="emd-btn emd-btn-primary"
                      onClick={() => setShowSource(false)}
                    >
                      {t('close')}
                    </button>
                  </div>
                </div>
                <pre className="emd-source-pre">
                  <code>{rawMd}</code>
                </pre>
              </section>
            ) : viewMode === 'deck' ? (
              <EmdDeckView doc={doc} theme={theme} hideCosts={hideCosts} isPrintMode={false} />
            ) : viewMode === 'workbook' ? (
              <EmdWorkbookView
                doc={doc}
                activeParams={doc.activeParams}
                onChangeParam={handleChangeParam}
                hideCosts={hideCosts}
              />
            ) : (
              <EmdDocumentView
                doc={doc}
                theme={theme}
                activeParams={doc.activeParams}
                onChangeParam={handleChangeParam}
                onApplyCase={handleApplyCase}
                onResetBase={handleResetBase}
                hideCosts={hideCosts}
                isPrintMode={false}
              />
            )
          ) : (
            <div className="emd-paper emd-empty-state">
              <div className="emd-empty-icon">
                <FileText size={32} />
              </div>
              <h2 className="emd-empty-title">EMD Viewer</h2>
              <p className="emd-empty-desc">{t('emptyDesc')}</p>
              <button type="button" className="emd-btn emd-btn-primary emd-empty-cta" onClick={handleOpenFileClick}>
                <Upload size={16} /> {t('openMdFileBtn')}
              </button>
            </div>
          )}
        </main>

        {/* Bottom Sheet: Actions */}
        {menuOpen && (
          <div className="emd-sheet-backdrop emd-no-print" onClick={() => setMenuOpen(false)}>
            <div className="emd-bottom-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="emd-sheet-handle" />
              <div className="emd-sheet-head">
                <strong>{t('docOptionsTitle')}</strong>
                <button type="button" className="emd-icon-close" onClick={() => setMenuOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="emd-sheet-actions">
                <button
                  type="button"
                  className="emd-action-row"
                  onClick={handleExportPdf}
                  disabled={!doc}
                >
                  <Printer size={18} />
                  <div>
                    <strong>{t('actionPrintTitle')}</strong>
                    <span>{t('actionPrintSub')}</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="emd-action-row"
                  onClick={handleShareMarkdown}
                  disabled={!doc}
                >
                  <Share2 size={18} />
                  <div>
                    <strong>{t('actionShareMdTitle')}</strong>
                    <span>{t('actionShareMdSub')}</span>
                  </div>
                </button>

                {hasDatasets && (
                  <button
                    type="button"
                    className="emd-action-row"
                    onClick={() => handleExportXlsx(true)}
                    disabled={!doc}
                  >
                    <FileSpreadsheet size={18} />
                    <div>
                      <strong>{t('actionShareXlsxTitle')}</strong>
                      <span>{t('actionShareXlsxSub')}</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  className="emd-action-row"
                  onClick={() => {
                    setShowSource((v) => !v);
                    setMenuOpen(false);
                  }}
                  disabled={!doc}
                >
                  <Code2 size={18} />
                  <div>
                    <strong>{showSource ? t('actionBackToVisual') : t('actionViewSourceTitle')}</strong>
                    <span>{t('actionViewSourceSub')}</span>
                  </div>
                </button>

                {hasCosts && (
                  <button
                    type="button"
                    className="emd-action-row"
                    onClick={() => {
                      const next = !hideCosts;
                      setHideCosts(next);
                      showToast(next ? t('toastHideCostsOn') : t('toastHideCostsOff'));
                    }}
                  >
                    {hideCosts ? <EyeOff size={18} /> : <Eye size={18} />}
                    <div>
                      <strong>{hideCosts ? t('actionHideCostsActiveTitle') : t('actionHideCostsTitle')}</strong>
                      <span>{t('actionHideCostsSub')}</span>
                    </div>
                  </button>
                )}
              </div>

              <div className="emd-sheet-section">
                <div className="emd-sheet-label">
                  <Palette size={13} /> {t('sectionTheme')}
                </div>
                <div className="emd-theme-chips">
                  {THEMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`emd-theme-chip ${theme === item.id ? 'is-active' : ''}`}
                      onClick={() => handleSelectTheme(item.id)}
                    >
                      <span className="emd-swatch" style={{ background: item.primary }}>
                        <span className="emd-swatch-dot" style={{ background: item.accent }} />
                      </span>
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="emd-sheet-section">
                <div className="emd-sheet-label">
                  <Type size={13} /> {t('sectionReadingSize')}
                </div>
                <div className="emd-scale-chips">
                  {[90, 100, 115].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`emd-btn ${fontScale === s ? 'emd-btn-primary' : ''}`}
                      onClick={() => handleSelectScale(s)}
                    >
                      {s === 90 ? t('sizeCompact') : s === 100 ? t('sizeNormal') : t('sizeLarge')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="emd-sheet-section">
                <div className="emd-sheet-label">
                  <Globe size={13} /> {t('sectionLanguage')}
                </div>
                <div className="emd-scale-chips">
                  {(['auto', 'en', 'es'] as const).map((lp) => (
                    <button
                      key={lp}
                      type="button"
                      className={`emd-btn ${langPref === lp ? 'emd-btn-primary' : ''}`}
                      onClick={() => handleSelectLangPref(lp)}
                    >
                      {lp === 'auto' ? t('langAuto') : lp === 'en' ? t('langEn') : t('langEs')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Sheet: Files & Recents (zero bundled reports on Android) */}
        {filesSheetOpen && (
          <div className="emd-sheet-backdrop emd-no-print" onClick={() => setFilesSheetOpen(false)}>
            <div className="emd-bottom-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="emd-sheet-handle" />
              <div className="emd-sheet-head">
                <strong>{t('documentsTitle')}</strong>
                <button type="button" className="emd-icon-close" onClick={() => setFilesSheetOpen(false)}>
                  <X size={18} />
                </button>
              </div>

              <button
                type="button"
                className="emd-btn emd-btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', marginBottom: 14 }}
                onClick={handleOpenFileClick}
              >
                <Upload size={15} /> {t('openFromDevice')}
              </button>

              {recents.length > 0 && (
                <div className="emd-sheet-section">
                  <div className="emd-sheet-label">
                    <Clock size={13} /> {t('recentsOffline')}
                  </div>
                  <div className="emd-file-list">
                    {recents.map((r) => (
                      <button
                        key={r.name}
                        type="button"
                        className={`emd-file-item ${fileName === r.name ? 'is-active' : ''}`}
                        onClick={() => {
                          loadMarkdownContent(r.name, r.markdown, false);
                          setFilesSheetOpen(false);
                          showToast(r.title);
                        }}
                      >
                        <strong>{r.title}</strong>
                        <span>
                          {r.name} · {r.savedAt}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!android && availableFiles.length > 0 && (
                <div className="emd-sheet-section">
                  <div className="emd-sheet-label">
                    <FileText size={13} /> {t('localServerFiles')}
                  </div>
                  <div className="emd-file-list">
                    {availableFiles.map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`emd-file-item ${fileName === f ? 'is-active' : ''}`}
                        onClick={() => {
                          loadServerFile(f);
                          setFilesSheetOpen(false);
                          showToast(f);
                        }}
                      >
                        <strong>{f.replace(/\.(emd|md|markdown)$/i, '').replace(/_/g, ' ')}</strong>
                        <span>{f}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {toastMsg && <div className="emd-toast emd-no-print">{toastMsg}</div>}
      </div>
    </I18nProvider>
  );
};
