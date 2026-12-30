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
  const initialFile = params.get('file');
  const android = useMemo(() => getAndroidBridge(), []);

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
      loadMarkdownContent(name || 'documento.md', content, true);
      setFilesSheetOpen(false);
      setMenuOpen(false);
      showToast(`Abierto: ${name || 'documento.md'}`);
    };
    return () => {
      delete win.__emdLoadDocument;
    };
  }, [loadMarkdownContent, showToast]);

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
      setFileName('reporte.md');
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
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-view-mode', viewMode);
    document.documentElement.style.setProperty('--emd-scale', `${fontScale}%`);
    if (android) {
      document.documentElement.setAttribute('data-android', '1');
    } else {
      document.documentElement.removeAttribute('data-android');
    }
  }, [theme, viewMode, fontScale, android]);

  const handleSelectTheme = (next: EmdThemeId) => {
    setTheme(next);
    savePreferredTheme(next);
    const label = THEMES.find((t) => t.id === next)?.label || next;
    showToast(`Tema: ${label}`);
  };

  const handleSelectScale = (next: number) => {
    setFontScale(next);
    saveFontScale(next);
    showToast(`Texto ${next}%`);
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
    showToast('Escenario restablecido a Base');
  }, [showToast]);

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
      showToast(`Abierto: ${file.name}`);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleCopySource = async () => {
    if (!rawMd) return;
    try {
      await navigator.clipboard.writeText(rawMd);
      setCopiedSource(true);
      showToast('Código copiado');
      window.setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      showToast('No se pudo copiar al portapapeles');
    }
  };

  const handleShareMarkdown = async () => {
    if (!rawMd) return;
    setMenuOpen(false);
    const name = fileName.endsWith('.md') ? fileName : `${fileName || 'documento'}.md`;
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
    showToast('Archivo .md descargado');
  };

  const handleExportXlsx = async (shareOnAndroid = false) => {
    if (!doc || !hasDatasets) return;
    setMenuOpen(false);
    const bytes = await buildWorkbookBuffer(doc, { hideCosts });
    const base = (fileName || 'reporte').replace(/\.md$/i, '');
    const outName = `${base}${hideCosts ? '_sin_costos' : ''}.xlsx`;

    if (android) {
      android.hapticTick();
      android.shareBase64File(
        outName,
        uint8ToBase64(bytes),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      if (shareOnAndroid) showToast('Compartiendo Excel...');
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
    showToast('Excel .xlsx descargado');
  };

  const handleExportPdf = async () => {
    if (!rawMd) return;
    setMenuOpen(false);

    if (android) {
      android.hapticTick();
      const title = doc?.frontmatter.title || fileName || 'Documento EMD';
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
    showToast(pdfMode === 'deck' ? 'Generando PDF 16:9...' : 'Generando PDF editorial...');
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
        }),
      });
      if (!res.ok) throw new Error('fallback');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const base = (fileName || 'reporte').replace(/\.md$/i, '');
      a.download = `${base}_${theme}${pdfMode === 'deck' ? '_slides' : ''}${hideCosts ? '_sin_costos' : ''}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF generado');
    } catch {
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  if (isPrintMode) {
    if (viewMode === 'deck') {
      return (
        <div className="emd-shell emd-shell-deck-print" data-theme={theme}>
          {doc ? <EmdDeckView doc={doc} theme={theme} hideCosts={hideCosts} isPrintMode={true} /> : null}
        </div>
      );
    }
    return (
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
    );
  }

  return (
    <div
      className="emd-shell"
      data-theme={theme}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file && (file.name.endsWith('.md') || file.name.endsWith('.markdown'))) {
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
            aria-label="Abrir o cambiar documento"
          >
            <FolderOpen size={15} />
            <span className="emd-file-label">{fileName || 'Abrir .md'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
            }}
          />

          {doc && (
            <div className="emd-view-switcher" role="tablist" aria-label="Modo de vista">
              <button
                type="button"
                className={`emd-view-tab ${!showSource && viewMode === 'report' ? 'is-active' : ''}`}
                onClick={() => {
                  setShowSource(false);
                  setViewMode('report');
                }}
              >
                <BookOpen size={13} /> <span>{doc.isPlainMarkdown ? 'Artículo' : 'Reporte'}</span>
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
                  <Presentation size={13} /> <span>Slides</span>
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
                  <Table2 size={13} /> <span>Hojas</span>
                </button>
              )}
              {doc.isPlainMarkdown && (
                <button
                  type="button"
                  className={`emd-view-tab ${showSource ? 'is-active' : ''}`}
                  onClick={() => setShowSource((v) => !v)}
                >
                  <Code2 size={13} /> <span>Código</span>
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
              aria-label="Tema visual"
            >
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          {doc && (
            <button
              type="button"
              className={`emd-btn ${showSource ? 'emd-btn-active' : ''}`}
              onClick={() => setShowSource((v) => !v)}
            >
              <Code2 size={14} />
              {showSource ? 'Vista visual' : 'Código fuente'}
            </button>
          )}

          {hasCosts && (
            <button
              type="button"
              className={`emd-btn ${hideCosts ? 'emd-btn-active' : ''}`}
              onClick={() => {
                setHideCosts((v) => !v);
                showToast(!hideCosts ? 'Modo Sin costos' : 'Mostrando costos');
              }}
            >
              {hideCosts ? <EyeOff size={14} /> : <Eye size={14} />}
              {hideCosts ? 'Sin costos' : 'Con costos'}
            </button>
          )}

          {hasDatasets && (
            <button type="button" className="emd-btn" onClick={() => handleExportXlsx(false)} disabled={!doc}>
              <FileSpreadsheet size={14} />
              Excel
            </button>
          )}

          <button
            type="button"
            className="emd-btn emd-btn-primary"
            onClick={handleExportPdf}
            disabled={!doc || exportingPdf}
          >
            <Download size={14} />
            {exportingPdf ? 'PDF...' : viewMode === 'deck' ? 'PDF 16:9' : 'Imprimir / PDF'}
          </button>
        </div>

        {/* Mobile minimal menu button */}
        <button
          type="button"
          className="emd-btn emd-mobile-only emd-icon-btn"
          onClick={() => setMenuOpen(true)}
          aria-label="Acciones"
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
                  <strong>{fileName || 'documento.md'}</strong>
                  <span>({rawMd.split('\n').length} líneas)</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="emd-btn" onClick={handleCopySource}>
                    {copiedSource ? <Check size={14} /> : <Copy size={14} />}
                    {copiedSource ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    className="emd-btn emd-btn-primary"
                    onClick={() => setShowSource(false)}
                  >
                    Cerrar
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
            <p className="emd-empty-desc">
              Abre cualquier archivo <code>.md</code> — reportes interactivos EMD o artículos
              Markdown convencionales — desde tu teléfono o compártelo desde Telegram, Hermes o
              Correo.
            </p>
            <button type="button" className="emd-btn emd-btn-primary emd-empty-cta" onClick={handleOpenFileClick}>
              <Upload size={16} /> Abrir archivo .md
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
              <strong>Opciones del documento</strong>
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
                  <strong>Imprimir / Guardar PDF</strong>
                  <span>Formato editorial limpio (vertical y horizontal)</span>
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
                  <strong>Compartir archivo .md</strong>
                  <span>Envía el archivo original por WhatsApp, Telegram o correo</span>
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
                    <strong>Compartir como Excel (.xlsx)</strong>
                    <span>Con hojas separadas y fórmulas vivas</span>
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
                  <strong>{showSource ? 'Volver a vista visual' : 'Ver código fuente (.md)'}</strong>
                  <span>Inspecciona o copia el texto Markdown original</span>
                </div>
              </button>

              {hasCosts && (
                <button
                  type="button"
                  className="emd-action-row"
                  onClick={() => {
                    const next = !hideCosts;
                    setHideCosts(next);
                    showToast(next ? 'Costos ocultos' : 'Mostrando costos');
                  }}
                >
                  {hideCosts ? <EyeOff size={18} /> : <Eye size={18} />}
                  <div>
                    <strong>{hideCosts ? 'Modo Sin costos (activo)' : 'Ocultar costos'}</strong>
                    <span>Quita tarifas y totales manteniendo horarios y beneficios</span>
                  </div>
                </button>
              )}
            </div>

            <div className="emd-sheet-section">
              <div className="emd-sheet-label">
                <Palette size={13} /> Tema visual
              </div>
              <div className="emd-theme-chips">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`emd-theme-chip ${theme === t.id ? 'is-active' : ''}`}
                    onClick={() => handleSelectTheme(t.id)}
                  >
                    <span className="emd-swatch" style={{ background: t.primary }}>
                      <span className="emd-swatch-dot" style={{ background: t.accent }} />
                    </span>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="emd-sheet-section">
              <div className="emd-sheet-label">
                <Type size={13} /> Tamaño de lectura
              </div>
              <div className="emd-scale-chips">
                {[90, 100, 115].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`emd-btn ${fontScale === s ? 'emd-btn-primary' : ''}`}
                    onClick={() => handleSelectScale(s)}
                  >
                    {s === 90 ? 'Compacto' : s === 100 ? 'Normal' : 'Grande'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet: Files & Recientes (zero bundled reports on Android) */}
      {filesSheetOpen && (
        <div className="emd-sheet-backdrop emd-no-print" onClick={() => setFilesSheetOpen(false)}>
          <div className="emd-bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="emd-sheet-handle" />
            <div className="emd-sheet-head">
              <strong>Documentos</strong>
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
              <Upload size={15} /> Abrir .md del dispositivo
            </button>

            {recents.length > 0 && (
              <div className="emd-sheet-section">
                <div className="emd-sheet-label">
                  <Clock size={13} /> Recientes (sin conexión)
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
                  <FileText size={13} /> Archivos locales del servidor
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
                      <strong>{f.replace(/\.md$/i, '').replace(/_/g, ' ')}</strong>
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
  );
};
