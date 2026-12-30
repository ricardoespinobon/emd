import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, StickyNote } from 'lucide-react';
import type {
  EmdCalloutDef,
  EmdChartDef,
  EmdKpiDef,
  EmdSlideDef,
  EmdTableDef,
  EmdThemeId,
  ParsedEmdDocument,
} from '../core/types';
import { getAndroidBridge } from '../core/android-bridge';
import { useI18n, type I18nKey } from '../core/i18n';
import { EmdChart } from './EmdChart';
import { EmdTable } from './EmdTable';
import { EmdKpi } from './EmdKpi';
import { EmdCallout } from './EmdCallout';

interface Props {
  doc: ParsedEmdDocument;
  theme: EmdThemeId;
  hideCosts?: boolean;
  isPrintMode?: boolean;
}

function buildAutoSlides(
  doc: ParsedEmdDocument,
  t: (key: I18nKey, vars?: Record<string, string | number>) => string
): EmdSlideDef[] {
  const slides: EmdSlideDef[] = [
    {
      layout: 'title',
      title: doc.frontmatter.title,
      subtitle: doc.frontmatter.subtitle,
      meta: [
        doc.frontmatter.period,
        doc.frontmatter.date ? t('deckAutoDatePrefix', { date: doc.frontmatter.date }) : '',
        doc.frontmatter.author,
      ]
        .filter(Boolean)
        .join(' · '),
    },
  ];

  let kpiIdx = 0;
  let tableIdx = 0;
  let chartIdx = 0;

  for (const blk of doc.blocks) {
    if (blk.kind === 'kpi') {
      slides.push({
        layout: 'kpi',
        title: t('deckAutoKpiTitle'),
        kpiIndex: kpiIdx++,
      });
    } else if (blk.kind === 'table') {
      slides.push({
        layout: 'table',
        title: blk.data.title || t('deckAutoTableTitle'),
        subtitle: blk.data.caption,
        tableIndex: tableIdx++,
        visibility: blk.data.visibility,
      });
    } else if (blk.kind === 'chart') {
      slides.push({
        layout: 'chart',
        title: blk.data.title,
        subtitle: blk.data.subtitle,
        chartIndex: chartIdx++,
        visibility: blk.data.visibility,
      });
    } else if (blk.kind === 'callout' && (blk.data.type === 'insight' || blk.data.type === 'risk' || blk.data.type === 'decision')) {
      slides.push({
        layout: 'bullets',
        title: blk.data.title,
        body: blk.data.body,
        visibility: blk.data.visibility,
      });
    }
  }

  return slides;
}

export const EmdDeckView: React.FC<Props> = ({
  doc,
  theme,
  hideCosts = false,
  isPrintMode = false,
}) => {
  const { t } = useI18n();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));
  const touchStartX = useRef<number | null>(null);
  const android = useMemo(() => getAndroidBridge(), []);

  useEffect(() => {
    const onResize = () => setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    android?.setFullscreen?.(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [android]);

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true);
    android?.hapticTick?.();
    if (android?.setFullscreen) {
      android.setFullscreen(true);
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, [android]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) exitFullscreen();
    else enterFullscreen();
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Allow native Android Back button to exit fullscreen cleanly
  useEffect(() => {
    const w = window as unknown as { __emdExitFullscreen?: () => void };
    w.__emdExitFullscreen = () => setIsFullscreen(false);
    const onFsChange = () => {
      if (!android && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      delete w.__emdExitFullscreen;
      document.removeEventListener('fullscreenchange', onFsChange);
      if (isFullscreen) android?.setFullscreen?.(false);
    };
  }, [android, isFullscreen]);

  const kpis = useMemo(
    () => doc.blocks.filter((b): b is { kind: 'kpi'; data: EmdKpiDef; line: number } => b.kind === 'kpi').map((b) => b.data),
    [doc.blocks]
  );
  const charts = useMemo(
    () => doc.blocks.filter((b): b is { kind: 'chart'; data: EmdChartDef; line: number } => b.kind === 'chart').map((b) => b.data),
    [doc.blocks]
  );
  const tables = useMemo(
    () => doc.blocks.filter((b): b is { kind: 'table'; data: EmdTableDef; line: number } => b.kind === 'table').map((b) => b.data),
    [doc.blocks]
  );
  const callouts = useMemo(
    () => doc.blocks.filter((b): b is { kind: 'callout'; data: EmdCalloutDef; line: number } => b.kind === 'callout').map((b) => b.data),
    [doc.blocks]
  );

  const slides = useMemo(() => {
    const raw = doc.slidesBlock?.slides?.length ? doc.slidesBlock.slides : buildAutoSlides(doc, t);
    return raw.filter((s) => !(hideCosts && s.visibility === 'cost') && s.visibility !== 'private');
  }, [doc, hideCosts, t]);

  const safeIdx = Math.min(currentIdx, Math.max(slides.length - 1, 0));

  useEffect(() => {
    if (isPrintMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' && isFullscreen) {
        exitFullscreen();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(i + 1, slides.length - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPrintMode, isFullscreen, exitFullscreen, slides.length]);

  // Compute adaptive chart height so charts NEVER clip vertically in short landscape or fullscreen
  const slideChartHeight = useMemo(() => {
    if (isPrintMode) return 310;
    if (isFullscreen) return Math.max(190, Math.min(420, viewportSize.h - 140));
    if (viewportSize.h <= 520) return Math.max(155, viewportSize.h - 240);
    return 290;
  }, [isPrintMode, isFullscreen, viewportSize.h]);

  const renderSlideCard = (slide: EmdSlideDef, idx: number) => {
    const isHero = slide.layout === 'title' || slide.layout === 'section' || slide.layout === 'closing';

    return (
      <section
        key={idx}
        className={`emd-slide ${isHero ? `emd-slide-${slide.layout}` : 'emd-slide-content'}`}
        data-theme={theme}
      >
        {!isHero && (
          <header className="emd-slide-header">
            <div style={{ minWidth: 0 }}>
              <h2 className="emd-slide-title">{slide.title}</h2>
              {slide.subtitle && <p className="emd-slide-subtitle">{slide.subtitle}</p>}
            </div>
            <span className="emd-slide-docname">{doc.frontmatter.title}</span>
          </header>
        )}

        <div className="emd-slide-body">
          {slide.layout === 'title' && (
            <div className="emd-slide-hero-inner">
              <div className="emd-slide-kicker">
                {doc.frontmatter.confidentiality || t('deckDefaultKicker')} · EMD {doc.frontmatter.emd}
              </div>
              <h1 className="emd-slide-hero-title">{slide.title}</h1>
              {slide.subtitle && <p className="emd-slide-hero-subtitle">{slide.subtitle}</p>}
              <div className="emd-slide-hero-rule" />
              {slide.meta && <p className="emd-slide-hero-meta">{slide.meta}</p>}
            </div>
          )}

          {slide.layout === 'section' && (
            <div className="emd-slide-hero-inner">
              <div className="emd-slide-kicker">{t('deckSectionKicker')}</div>
              <h1 className="emd-slide-hero-title">{slide.title}</h1>
              {slide.subtitle && <p className="emd-slide-hero-subtitle">{slide.subtitle}</p>}
            </div>
          )}

          {slide.layout === 'kpi' && (
            <div className="emd-slide-stack">
              {slide.kpiIndex !== undefined && kpis[slide.kpiIndex] && (
                <EmdKpi
                  kpi={kpis[slide.kpiIndex]}
                  datasets={doc.datasets}
                  defaultCurrency={doc.frontmatter.currency}
                  hideCosts={hideCosts}
                />
              )}
              {slide.bullets && slide.bullets.length > 0 && (
                <ul className="emd-slide-bullets">
                  {slide.bullets.map((b, bi) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {slide.layout === 'chart' && slide.chartIndex !== undefined && charts[slide.chartIndex] && (() => {
            const c = charts[slide.chartIndex];
            const ds = doc.datasets[c.dataset];
            if (!ds) return null;
            return (
              <div className="emd-slide-embed">
                <EmdChart
                  chart={{ ...c, title: '', subtitle: undefined, height: 'md' }}
                  dataset={ds}
                  theme={theme}
                  defaultCurrency={doc.frontmatter.currency}
                  isPrintMode={isPrintMode}
                  hideCosts={hideCosts}
                  heightPx={slideChartHeight}
                />
              </div>
            );
          })()}

          {slide.layout === 'table' && slide.tableIndex !== undefined && tables[slide.tableIndex] && (() => {
            const t = tables[slide.tableIndex];
            const ds = doc.datasets[t.dataset];
            if (!ds) return null;
            return (
              <div className="emd-slide-embed">
                <EmdTable
                  table={{ ...t, title: undefined, caption: undefined, searchable: false, compact: true }}
                  dataset={ds}
                  defaultCurrency={doc.frontmatter.currency}
                  hideCosts={hideCosts}
                />
              </div>
            );
          })()}

          {slide.layout === 'bullets' && (
            <div className="emd-slide-stack">
              {slide.body && <p className="emd-slide-lead">{slide.body}</p>}
              {slide.bullets && (
                <ul className="emd-slide-bullets">
                  {slide.bullets.map((b, bi) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {slide.layout === 'two-column' && (
            <div className="emd-slide-twocol">
              {[slide.left, slide.right].map((col, ci) => (
                <div key={ci} className="emd-slide-col">
                  {col?.title && <h3 className="emd-slide-col-title">{col.title}</h3>}
                  {col?.body && <p className="emd-slide-lead">{col.body}</p>}
                  {col?.bullets && (
                    <ul className="emd-slide-bullets">
                      {col.bullets.map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {col?.tableIndex !== undefined && tables[col.tableIndex] && (() => {
                    const t = tables[col.tableIndex];
                    const ds = doc.datasets[t.dataset];
                    return ds ? (
                      <EmdTable
                        table={{ ...t, title: undefined, caption: undefined, searchable: false, compact: true }}
                        dataset={ds}
                        defaultCurrency={doc.frontmatter.currency}
                        hideCosts={hideCosts}
                      />
                    ) : null;
                  })()}
                  {col?.chartIndex !== undefined && charts[col.chartIndex] && (() => {
                    const c = charts[col.chartIndex];
                    const ds = doc.datasets[c.dataset];
                    return ds ? (
                      <EmdChart
                        chart={{ ...c, title: '', subtitle: undefined, height: 'sm' }}
                        dataset={ds}
                        theme={theme}
                        defaultCurrency={doc.frontmatter.currency}
                        isPrintMode={isPrintMode}
                        hideCosts={hideCosts}
                        heightPx={Math.min(220, slideChartHeight)}
                      />
                    ) : null;
                  })()}
                </div>
              ))}
            </div>
          )}

          {slide.layout === 'quote' && (
            <blockquote className="emd-slide-quote">
              <p>“{slide.quote || slide.body}”</p>
              {slide.attribution && <footer>— {slide.attribution}</footer>}
            </blockquote>
          )}

          {slide.layout === 'closing' && (
            <div className="emd-slide-hero-inner">
              <div className="emd-slide-kicker">{t('deckClosingKicker')}</div>
              <h1 className="emd-slide-hero-title">{slide.title}</h1>
              <div className="emd-slide-hero-rule" />
              {slide.bullets && (
                <ul className="emd-slide-closing-list">
                  {slide.bullets.map((b, bi) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              )}
              {!slide.bullets && callouts[0] && <EmdCallout callout={callouts[0]} hideCosts={hideCosts} />}
            </div>
          )}
        </div>

        <footer className="emd-slide-footer">
          <span className="emd-slide-footer-src">{doc.frontmatter.source || doc.frontmatter.title}</span>
          <span>
            {idx + 1} / {slides.length}
          </span>
        </footer>
      </section>
    );
  };

  if (isPrintMode) {
    return (
      <div className="emd-deck-print-root">
        {slides.map((s, idx) => renderSlideCard(s, idx))}
      </div>
    );
  }

  const activeSlide = slides[safeIdx];

  const touchHandlers = {
    onTouchStart: (e: React.TouchEvent) => {
      touchStartX.current = e.touches[0]?.clientX ?? null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchStartX.current === null) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
      const dx = endX - touchStartX.current;
      touchStartX.current = null;
      if (Math.abs(dx) > 45) {
        if (dx < 0) setCurrentIdx((i) => Math.min(i + 1, slides.length - 1));
        else setCurrentIdx((i) => Math.max(i - 1, 0));
      }
    },
  };

  if (isFullscreen) {
    return (
      <div className="emd-deck-fullscreen" data-theme={theme} {...touchHandlers}>
        {activeSlide && renderSlideCard(activeSlide, safeIdx)}

        <div className="emd-fs-hud emd-no-print">
          <button
            type="button"
            className="emd-fs-btn"
            disabled={safeIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            aria-label={t('deckPrevAria')}
          >
            <ChevronLeft size={16} />
          </button>
          <span className="emd-fs-count">
            {safeIdx + 1} / {slides.length}
          </span>
          <button
            type="button"
            className="emd-fs-btn"
            disabled={safeIdx >= slides.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(slides.length - 1, i + 1))}
            aria-label={t('deckNextAria')}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="emd-fs-btn emd-fs-exit"
            onClick={exitFullscreen}
            aria-label={t('deckExitFsAria')}
          >
            <Minimize2 size={14} /> {t('deckExitFsBtn')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="emd-deck-stage">
      <div className="emd-deck-canvas-wrap" {...touchHandlers}>
        {activeSlide && renderSlideCard(activeSlide, safeIdx)}
      </div>

      <div className="emd-deck-controls emd-no-print">
        <div className="emd-deck-nav-group">
          <button
            type="button"
            className="emd-btn"
            disabled={safeIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={15} /> {t('deckPrevBtn')}
          </button>
          <span className="emd-deck-counter">
            <strong>{safeIdx + 1}</strong> / {slides.length}
          </span>
          <button
            type="button"
            className="emd-btn"
            disabled={safeIdx >= slides.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(slides.length - 1, i + 1))}
          >
            {t('deckNextBtn')} <ChevronRight size={15} />
          </button>
        </div>

        <div className="emd-deck-dots">
          {slides.map((s, i) => (
            <button
              key={i}
              type="button"
              title={`${i + 1}. ${s.title}`}
              className={`emd-deck-dot ${i === safeIdx ? 'is-active' : ''}`}
              onClick={() => setCurrentIdx(i)}
            />
          ))}
        </div>

        <div className="emd-deck-nav-group">
          {activeSlide?.notes && (
            <button
              type="button"
              className={`emd-btn ${showNotes ? 'emd-btn-active' : ''}`}
              onClick={() => setShowNotes((v) => !v)}
            >
              <StickyNote size={14} /> {t('deckNotesBtn')}
            </button>
          )}
          <button type="button" className="emd-btn emd-btn-primary" onClick={toggleFullscreen}>
            <Maximize2 size={14} /> {t('deckFullscreenBtn')}
          </button>
        </div>
      </div>

      {showNotes && activeSlide?.notes && (
        <div className="emd-deck-notes emd-no-print">
          <strong>{t('deckPresenterNotes')}</strong> {activeSlide.notes}
        </div>
      )}
    </div>
  );
};
