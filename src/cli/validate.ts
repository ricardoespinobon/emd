import fs from 'node:fs';
import path from 'node:path';
import { parseEmdDocument } from '../core/parser';

const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run validate -- <file.emd|.md>');
  process.exit(2);
}

const fullPath = path.resolve(target);
if (!fs.existsSync(fullPath)) {
  console.error(`File not found: ${fullPath}`);
  process.exit(2);
}

const raw = fs.readFileSync(fullPath, 'utf-8');
const doc = parseEmdDocument(raw, undefined, { fileName: path.basename(fullPath) });
const errors = doc.issues.filter((i) => i.level === 'error');
const warnings = doc.issues.filter((i) => i.level === 'warning');

console.log(`File:     ${path.basename(fullPath)}`);
console.log(`Title:    ${doc.frontmatter.title}`);
console.log(`Profile:  ${doc.frontmatter.profile} | Theme: ${doc.frontmatter.theme} | EMD ${doc.frontmatter.emd}`);
console.log(`Datasets: ${Object.keys(doc.datasets).join(', ') || '(none)'}`);
if (doc.scenario) {
  console.log(`Scenario: ${doc.scenario.id} (${doc.scenario.params.length} levers, ${doc.scenario.cases?.length ?? 0} cases)`);
}
if (doc.slidesBlock) {
  console.log(`Slides:   ${doc.slidesBlock.slides.length} slides (${doc.slidesBlock.aspect || '16:9'})`);
}
console.log(`Blocks:   ${doc.blocks.length} (${doc.blocks.filter((b) => b.kind === 'table').length} tables, ${doc.blocks.filter((b) => b.kind === 'chart').length} charts, ${doc.blocks.filter((b) => b.kind === 'kpi').length} KPIs, ${doc.blocks.filter((b) => b.kind === 'callout').length} callouts)`);

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) {
    console.log(`  [WARN] ${w.code}${w.line ? ` (L${w.line})` : ''}: ${w.message}`);
  }
}

if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) {
    console.error(`  [FAIL] ${e.code}${e.line ? ` (L${e.line})` : ''}: ${e.message}`);
  }
  process.exit(1);
}

console.log('\nVALIDATION OK (0 errors)');
