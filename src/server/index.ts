import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { renderMarkdownToPdfBuffer } from '../cli/export-pdf';
import type { EmdThemeId } from '../core/types';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIST_DIR = path.join(ROOT, 'dist');
const EXAMPLES_DIR = path.join(ROOT, 'examples');
const PORT = Number(process.env.PORT || 4174);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.emd': 'text/markdown; charset=utf-8',
};

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname === '/api/files' && req.method === 'GET') {
      const files = fs.existsSync(EXAMPLES_DIR)
        ? fs.readdirSync(EXAMPLES_DIR).filter((f) => /\.(emd|md)$/i.test(f)).sort()
        : [];
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ files }));
      return;
    }

    if (pathname === '/api/file' && req.method === 'GET') {
      const name = path.basename(urlObj.searchParams.get('name') || '');
      const full = path.join(EXAMPLES_DIR, name);
      if (!name || !fs.existsSync(full)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(fs.readFileSync(full, 'utf-8'));
      return;
    }

    if (pathname === '/api/pdf' && req.method === 'POST') {
      const raw = await readBody(req);
      const body = JSON.parse(raw) as {
        markdown: string;
        theme?: EmdThemeId;
        mode?: 'report' | 'deck';
        hideCosts?: boolean;
        lang?: 'en' | 'es';
        paramOverrides?: Record<string, number>;
      };
      const pdf = await renderMarkdownToPdfBuffer({
        markdown: body.markdown,
        distDir: DIST_DIR,
        theme: body.theme,
        mode: body.mode,
        hideCosts: body.hideCosts,
        lang: body.lang,
        paramOverrides: body.paramOverrides,
      });
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdf.byteLength),
      });
      res.end(pdf);
      return;
    }

    // Serve built frontend static assets
    if (fs.existsSync(DIST_DIR)) {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const full = path.join(DIST_DIR, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
        return;
      }
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end((err as Error).message || 'Internal error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`EMD Viewer listening at http://127.0.0.1:${PORT}`);
});
