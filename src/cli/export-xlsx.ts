import fs from 'node:fs';
import path from 'node:path';
import { parseEmdDocument } from '../core/parser';
import { buildWorkbookBuffer } from '../core/export-xlsx';

async function main() {
  const input = process.argv[2];
  const output = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : undefined;
  const hideCosts = process.argv.includes('--hide-costs');
  const langArg = process.argv.find((a) => a.startsWith('--lang='))?.split('=')[1] as 'en' | 'es' | undefined;
  const locale = langArg === 'es' ? 'es' : 'en';

  if (!input) {
    console.error('Usage: npm run export:xlsx -- <input.emd|.md> [output.xlsx] [--hide-costs] [--lang=en|es]');
    process.exit(2);
  }

  const inPath = path.resolve(input);
  const raw = fs.readFileSync(inPath, 'utf-8');
  const doc = parseEmdDocument(raw);
  const errors = doc.issues.filter((i) => i.level === 'error');
  if (errors.length > 0) {
    console.error('Validation failed (fail-closed):');
    errors.forEach((e) => console.error(`  - [${e.code}] ${e.message}`));
    process.exit(1);
  }

  const bytes = await buildWorkbookBuffer(doc, { hideCosts, locale });
  const costSuffix = hideCosts ? (locale === 'es' ? '_sin_costos' : '_no_costs') : '';
  const outPath = output
    ? path.resolve(output)
    : inPath.replace(/\.(emd|md|markdown)$/i, '') + `${costSuffix}.xlsx`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, bytes);
  const totalSheets = Object.keys(doc.datasets).length + (doc.scenario ? 1 : 0);
  console.log(`XLSX generated: ${outPath} (${bytes.byteLength} bytes, ${totalSheets} sheets)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
