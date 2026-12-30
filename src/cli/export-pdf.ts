import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { parseEmdDocument } from '../core/parser';
import type { EmdThemeId, EmdViewMode } from '../core/types';

export function findChromeExecutable(): string {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/opt/google/chrome/chrome',
  ].filter(Boolean) as string[];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Local Chrome/Chromium executable not found for PDF export.');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serveDistDir(distDir: string): Promise<{ server: http.Server; url: string }> {
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
  };

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const full = path.join(distDir, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full);
        res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

export async function renderMarkdownToPdfBuffer(opts: {
  markdown: string;
  distDir: string;
  theme?: EmdThemeId;
  mode?: 'report' | 'deck';
  hideCosts?: boolean;
  lang?: 'en' | 'es';
  paramOverrides?: Record<string, number>;
  screenshotPath?: string;
  screenshotMode?: EmdViewMode;
}): Promise<Buffer> {
  const doc = parseEmdDocument(opts.markdown, opts.paramOverrides);
  const errors = doc.issues.filter((i) => i.level === 'error');
  if (errors.length > 0) {
    throw new Error(
      `EMD validation failed:\n${errors.map((e) => `  - [${e.code}] ${e.message}`).join('\n')}`
    );
  }

  const theme = opts.theme || doc.frontmatter.theme || 'quiet-luxury';
  const hideCosts = Boolean(opts.hideCosts);
  const mode = opts.mode || (doc.frontmatter.profile === 'deck' ? 'deck' : 'report');
  const { server, url } = await serveDistDir(opts.distDir);

  const browser = await chromium.launch({
    executablePath: findChromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.addInitScript(
      (payload: { md: string; params?: Record<string, number> }) => {
        const w = window as unknown as {
          __EMD_SOURCE__: string;
          __EMD_PARAMS__?: Record<string, number>;
        };
        w.__EMD_SOURCE__ = payload.md;
        if (payload.params && Object.keys(payload.params).length > 0) {
          w.__EMD_PARAMS__ = payload.params;
        }
      },
      { md: opts.markdown, params: opts.paramOverrides }
    );

    const langParam = opts.lang ? `&lang=${encodeURIComponent(opts.lang)}` : '';

    if (opts.screenshotPath) {
      const sMode = opts.screenshotMode || mode;
      await page.goto(
        `${url}/?mode=${encodeURIComponent(sMode)}&theme=${encodeURIComponent(theme)}&hideCosts=${hideCosts ? '1' : '0'}${langParam}`,
        { waitUntil: 'networkidle' }
      );
      await page.waitForTimeout(550);
      fs.mkdirSync(path.dirname(opts.screenshotPath), { recursive: true });
      await page.screenshot({ path: opts.screenshotPath, fullPage: sMode === 'report' });
    }

    if (mode === 'deck') {
      await page.setViewportSize({ width: 1122, height: 631 });
    }
    await page.goto(
      `${url}/?print=1&mode=${encodeURIComponent(mode)}&theme=${encodeURIComponent(theme)}&hideCosts=${hideCosts ? '1' : '0'}${langParam}`,
      { waitUntil: 'networkidle' }
    );
    await page.waitForTimeout(500);

    if (mode === 'deck') {
      // 16:9 widescreen slide PDF — uses CSS @page deck-page (297mm x 167mm)
      const pdf = await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        displayHeaderFooter: false,
      });
      return Buffer.from(pdf);
    }

    const headerTitle = escapeHtml(doc.frontmatter.title);
    const headerPeriod = escapeHtml(doc.frontmatter.period || doc.frontmatter.date || '');
    const footerLeft = escapeHtml(
      [doc.frontmatter.confidentiality, doc.frontmatter.source].filter(Boolean).join(' · ')
    );

    const pageWord = opts.lang === 'es' ? 'Página' : 'Page';
    const ofWord = opts.lang === 'es' ? 'de' : 'of';
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="box-sizing:border-box;width:100%;font-family:'DejaVu Sans',sans-serif;font-size:7.5pt;color:#6c7782;padding:0 14mm;display:flex;justify-content:space-between;align-items:center;">
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:12px;">${headerTitle}</span>
          <span style="flex-shrink:0;white-space:nowrap;">${headerPeriod}</span>
        </div>`,
      footerTemplate: `
        <div style="box-sizing:border-box;width:100%;font-family:'DejaVu Sans',sans-serif;font-size:7.5pt;color:#6c7782;padding:0 14mm;display:flex;justify-content:space-between;align-items:center;">
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:16px;">${footerLeft}</span>
          <span style="flex-shrink:0;white-space:nowrap;">${pageWord} <span class="pageNumber"></span> ${ofWord} <span class="totalPages"></span></span>
        </div>`,
    });

    return Buffer.from(pdf);
  } finally {
    await browser.close();
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = process.argv[2];
  const output = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : undefined;
  const themeArg = process.argv.find((a) => a.startsWith('--theme='))?.split('=')[1] as EmdThemeId | undefined;
  const modeArg = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1] as 'report' | 'deck' | undefined;
  const langArg = process.argv.find((a) => a.startsWith('--lang='))?.split('=')[1] as 'en' | 'es' | undefined;
  const screenshotArg = process.argv.find((a) => a.startsWith('--screenshot='))?.split('=')[1];
  const screenshotModeArg = process.argv.find((a) => a.startsWith('--screenshot-mode='))?.split('=')[1] as EmdViewMode | undefined;
  const hideCosts = process.argv.includes('--hide-costs');

  if (!input) {
    console.error('Usage: npm run export:pdf -- <input.emd|.md> [output.pdf] [--mode=report|deck] [--theme=quiet-luxury] [--lang=en|es] [--hide-costs] [--screenshot=screen.png] [--screenshot-mode=report|deck|workbook]');
    process.exit(2);
  }

  const inPath = path.resolve(input);
  const outPath = output
    ? path.resolve(output)
    : inPath.replace(/\.(emd|md|markdown)$/i, '') + (modeArg === 'deck' ? '_slides' : '') + (themeArg ? `_${themeArg}` : '') + '.pdf';
  const distDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../dist');

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    console.error('Viewer bundle missing: run `npm run build` first.');
    process.exit(2);
  }

  const markdown = fs.readFileSync(inPath, 'utf-8');
  renderMarkdownToPdfBuffer({
    markdown,
    distDir,
    theme: themeArg,
    mode: modeArg,
    hideCosts,
    lang: langArg,
    screenshotPath: screenshotArg ? path.resolve(screenshotArg) : undefined,
    screenshotMode: screenshotModeArg,
  })
    .then((buf) => {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      console.log(`PDF generated: ${outPath} (${buf.byteLength} bytes)`);
    })
    .catch((err) => {
      console.error(err.message || err);
      process.exit(1);
    });
}
