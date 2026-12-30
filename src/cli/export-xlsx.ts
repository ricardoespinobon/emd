import fs from 'node:fs';
import path from 'node:path';
import { parseEmdDocument } from '../core/parser';
import { buildWorkbookBuffer } from '../core/export-xlsx';

async function main() {
  const input = process.argv[2];
  const output = process.argv[3];
  const hideCosts = process.argv.includes('--hide-costs');

  if (!input) {
    console.error('Uso: npm run export:xlsx -- <entrada.md> [salida.xlsx] [--hide-costs]');
    process.exit(2);
  }

  const inPath = path.resolve(input);
  const raw = fs.readFileSync(inPath, 'utf-8');
  const doc = parseEmdDocument(raw);
  const errors = doc.issues.filter((i) => i.level === 'error');
  if (errors.length > 0) {
    console.error('Validación fallida (fail-closed):');
    errors.forEach((e) => console.error(`  - [${e.code}] ${e.message}`));
    process.exit(1);
  }

  const bytes = await buildWorkbookBuffer(doc, { hideCosts });
  const outPath = output
    ? path.resolve(output)
    : inPath.replace(/\.md$/i, '') + (hideCosts ? '_sin_costos.xlsx' : '.xlsx');

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, bytes);
  const totalSheets = Object.keys(doc.datasets).length + (doc.scenario ? 1 : 0);
  console.log(`XLSX generado: ${outPath} (${bytes.byteLength} bytes, ${totalSheets} hojas)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
