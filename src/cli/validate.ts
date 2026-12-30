import fs from 'node:fs';
import path from 'node:path';
import { parseEmdDocument } from '../core/parser';

const target = process.argv[2];
if (!target) {
  console.error('Uso: npm run validate -- <archivo.md>');
  process.exit(2);
}

const fullPath = path.resolve(target);
if (!fs.existsSync(fullPath)) {
  console.error(`Archivo no encontrado: ${fullPath}`);
  process.exit(2);
}

const raw = fs.readFileSync(fullPath, 'utf-8');
const doc = parseEmdDocument(raw);
const errors = doc.issues.filter((i) => i.level === 'error');
const warnings = doc.issues.filter((i) => i.level === 'warning');

console.log(`Archivo:  ${path.basename(fullPath)}`);
console.log(`Título:   ${doc.frontmatter.title}`);
console.log(`Perfil:   ${doc.frontmatter.profile} | Tema: ${doc.frontmatter.theme} | EMD ${doc.frontmatter.emd}`);
console.log(`Datasets: ${Object.keys(doc.datasets).join(', ') || '(ninguno)'}`);
if (doc.scenario) {
  console.log(`Escenario: ${doc.scenario.id} (${doc.scenario.params.length} palancas, ${doc.scenario.cases?.length ?? 0} casos)`);
}
if (doc.slidesBlock) {
  console.log(`Slides:   ${doc.slidesBlock.slides.length} láminas (${doc.slidesBlock.aspect || '16:9'})`);
}
console.log(`Bloques:  ${doc.blocks.length} (${doc.blocks.filter((b) => b.kind === 'table').length} tablas, ${doc.blocks.filter((b) => b.kind === 'chart').length} gráficas, ${doc.blocks.filter((b) => b.kind === 'kpi').length} KPIs, ${doc.blocks.filter((b) => b.kind === 'callout').length} callouts)`);

if (warnings.length > 0) {
  console.log(`\nAdvertencias (${warnings.length}):`);
  for (const w of warnings) {
    console.log(`  [WARN] ${w.code}${w.line ? ` (L${w.line})` : ''}: ${w.message}`);
  }
}

if (errors.length > 0) {
  console.error(`\nErrores (${errors.length}):`);
  for (const e of errors) {
    console.error(`  [FAIL] ${e.code}${e.line ? ` (L${e.line})` : ''}: ${e.message}`);
  }
  process.exit(1);
}

console.log('\nVALIDACION OK (0 errores)');
