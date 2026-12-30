import React, { useCallback, useRef } from 'react';
import { marked } from 'marked';
import type { EmdThemeId, ParsedEmdDocument } from '../core/types';
import { useI18n } from '../core/i18n';
import { EmdChart } from './EmdChart';
import { EmdTable } from './EmdTable';
import { EmdKpi } from './EmdKpi';
import { EmdCallout } from './EmdCallout';
import { EmdScenarioPanel } from './EmdScenarioPanel';

interface Props {
  doc: ParsedEmdDocument;
  theme: EmdThemeId;
  activeParams: Record<string, number>;
  onChangeParam: (key: string, value: number) => void;
  onApplyCase: (overrides: Record<string, number>) => void;
  onResetBase: () => void;
  hideCosts?: boolean;
  isPrintMode?: boolean;
}

/**
 * GitHub-compatible heading slugifier (preserves Unicode letters like áéíóúñ).
 */
export function slugifyHeading(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Accent-stripped ASCII slug alias so both #analisis and #análisis resolve cleanly.
 */
export function slugifyAscii(raw: string): string {
  return slugifyHeading(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function renderMarkdownWithHeadingIds(
  md: string,
  usedSlugs: Map<string, number>
): string {
  // Convert Obsidian internal heading wikilinks [[#Sección|Texto]] or [[#Sección]] to standard links
  const preprocessed = md.replace(/\[\[#([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, label) => {
    const slug = slugifyHeading(target);
    return `[${(label || target).trim()}](#${slug})`;
  });

  const rawHtml = marked.parse(preprocessed, { async: false }) as string;

  // Add id + data-slug-ascii to every h1..h6 and wrap tables for responsive scroll
  return rawHtml
    .replace(/<(h[1-6])>([\s\S]*?)<\/\1>/gi, (_match, tag: string, inner: string) => {
      const base = slugifyHeading(inner) || 'seccion';
      const count = usedSlugs.get(base) ?? 0;
      usedSlugs.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count}`;
      const asciiBase = slugifyAscii(inner) || base;
      const asciiId = count === 0 ? asciiBase : `${asciiBase}-${count}`;
      return `<${tag} id="${id}" data-slug-ascii="${asciiId}">${inner}</${tag}>`;
    })
    .replace(/<table>/g, '<div class="emd-table-scroll"><table>')
    .replace(/<\/table>/g, '</table></div>');
}

export const EmdDocumentView: React.FC<Props> = ({
  doc,
  theme,
  activeParams,
  onChangeParam,
  onApplyCase,
  onResetBase,
  hideCosts = false,
  isPrintMode = false,
}) => {
  const { t } = useI18n();
  const { frontmatter, blocks, datasets, issues } = doc;
  const errors = issues.filter((i) => i.level === 'error');
  const articleRef = useRef<HTMLElement | null>(null);

  // Intercept internal #anchor TOC links and scroll smoothly to the matching heading
  const handleArticleClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const anchor = (e.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href');
    if (!rawHref || !rawHref.startsWith('#')) return;

    e.preventDefault();
    const rawFragment = rawHref.slice(1);
    let decoded = rawFragment;
    try {
      decoded = decodeURIComponent(rawFragment);
    } catch {
      // keep rawFragment
    }

    const root = articleRef.current;
    if (!root) return;

    const targetLower = decoded.trim().toLowerCase();
    const targetSlug = slugifyHeading(decoded);
    const targetAscii = slugifyAscii(decoded);

    const headings = Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, [id]'));
    const match =
      headings.find((el) => el.id === decoded) ||
      headings.find((el) => el.id.toLowerCase() === targetLower) ||
      headings.find((el) => el.id === targetSlug) ||
      headings.find((el) => el.dataset.slugAscii === targetAscii) ||
      headings.find((el) => el.id.startsWith(targetSlug) || (el.dataset.slugAscii || '').startsWith(targetAscii));

    if (match) {
      match.scrollIntoView({ behavior: 'smooth', block: 'start' });
      match.classList.remove('emd-anchor-flash');
      // force reflow to restart subtle highlight animation
      void match.offsetWidth;
      match.classList.add('emd-anchor-flash');
    }
  }, []);

  // Track unique heading slugs across all markdown blocks in the document
  const usedSlugs = new Map<string, number>();

  return (
    <article
      ref={articleRef}
      className="emd-paper"
      data-theme={theme}
      onClick={handleArticleClick}
    >
      {errors.length > 0 && !isPrintMode && (
        <div className="emd-issues-banner">
          <strong>{t('validationBanner', { n: errors.length })}</strong>
          <ul>
            {errors.map((err, idx) => (
              <li key={idx}>
                <code>{err.code}</code> {err.line ? `(L${err.line})` : ''}: {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <header className="emd-doc-header">
        <div className="emd-doc-kicker">
          <span>
            {doc.isPlainMarkdown
              ? t('plainMdKicker')
              : `${
                  frontmatter.profile === 'brief'
                    ? t('profileBrief')
                    : frontmatter.profile === 'workbook'
                      ? t('profileWorkbook')
                      : frontmatter.profile === 'deck'
                        ? t('profileDeck')
                        : t('profileReport')
                } · EMD ${frontmatter.emd}`}
          </span>
          {doc.isPlainMarkdown ? (
            <span className="emd-doc-conf">{t('plainMdBadge')}</span>
          ) : (
            frontmatter.confidentiality && (
              <span className="emd-doc-conf">{frontmatter.confidentiality}</span>
            )
          )}
        </div>
        <h1 className="emd-doc-title" id={slugifyHeading(frontmatter.title)} data-slug-ascii={slugifyAscii(frontmatter.title)}>
          {frontmatter.title}
        </h1>
        {frontmatter.subtitle && <p className="emd-doc-subtitle">{frontmatter.subtitle}</p>}
        <div className="emd-doc-meta">
          {frontmatter.period && (
            <span>
              <strong>{t('metaPeriod')}</strong> {frontmatter.period}
            </span>
          )}
          {frontmatter.date && (
            <span>
              <strong>{t('metaDate')}</strong> {frontmatter.date}
            </span>
          )}
          {frontmatter.currency && (
            <span>
              <strong>{t('metaCurrency')}</strong> {frontmatter.currency}
            </span>
          )}
          {frontmatter.author && (
            <span>
              <strong>{t('metaAuthor')}</strong> {frontmatter.author}
            </span>
          )}
          {frontmatter.source && (
            <span>
              <strong>{t('metaSource')}</strong> {frontmatter.source}
            </span>
          )}
        </div>
      </header>

      {blocks.map((blk, idx) => {
        if (blk.kind === 'dataset' || blk.kind === 'slides') return null;

        if (blk.kind === 'markdown') {
          const html = renderMarkdownWithHeadingIds(blk.content, usedSlugs);
          return (
            <div
              key={`md-${idx}`}
              className="emd-prose"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (blk.kind === 'scenario') {
          return (
            <EmdScenarioPanel
              key={`sc-${idx}`}
              doc={doc}
              scenario={blk.data}
              activeParams={activeParams}
              onChangeParam={onChangeParam}
              onApplyCase={onApplyCase}
              onResetBase={onResetBase}
              isPrintMode={isPrintMode}
            />
          );
        }

        if (blk.kind === 'kpi') {
          return (
            <EmdKpi
              key={`kpi-${idx}`}
              kpi={blk.data}
              datasets={datasets}
              defaultCurrency={frontmatter.currency}
              hideCosts={hideCosts}
            />
          );
        }

        if (blk.kind === 'table') {
          if ((hideCosts && blk.data.visibility === 'cost') || blk.data.visibility === 'private') {
            return null;
          }
          const ds = datasets[blk.data.dataset];
          if (!ds) return null;
          return (
            <EmdTable
              key={`tbl-${idx}`}
              table={blk.data}
              dataset={ds}
              defaultCurrency={frontmatter.currency}
              hideCosts={hideCosts}
            />
          );
        }

        if (blk.kind === 'chart') {
          const ds = datasets[blk.data.dataset];
          if (!ds) return null;
          return (
            <EmdChart
              key={`cht-${idx}`}
              chart={blk.data}
              dataset={ds}
              theme={theme}
              defaultCurrency={frontmatter.currency}
              isPrintMode={isPrintMode}
              hideCosts={hideCosts}
            />
          );
        }

        if (blk.kind === 'callout') {
          return <EmdCallout key={`co-${idx}`} callout={blk.data} hideCosts={hideCosts} />;
        }

        return null;
      })}
    </article>
  );
};
