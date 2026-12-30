# EMD Roadmap

> **Guiding principle:** Keep the EMD specification small, strict, and effortless for any AI to generate accurately on the first try. Complexity belongs in the viewer and exporters — never in the file grammar.

---

## Completed (`v0.2.x` MVP)

- **EMD v0.2 declarative standard** (`emd-dataset`, `emd-table`, `emd-chart`, `emd-kpi`, `emd-callout`, `emd-scenario`, `emd-slides`, `visibility: cost`).
- **Official `.emd` file extension** (`v0.2.7`) with clean OS association while keeping full compatibility with conventional `.md` files, plus narrative-first layout (`emd-dataset` at the bottom of the file).
- **Safe zero-`eval` formula engine**, fail-closed CLI validator, deterministic editorial PDF (mixed portrait/landscape + 16:9 deck), and live-formula `.xlsx` export.
- **Bilingual Web/Desktop & Native Android Viewer** (automatic English/Spanish matching device locale, 3 themes, Share Sheet + default `.emd`/`.md` handler, Print, fullscreen landscape slides).
- **Drop-in AI Agent Skill** (`skill/emd-reports/SKILL.md`) and copy-paste guide (`AI-SKILL.md`).

---

## Planned Next Steps

### 1. Lightweight Cross-Platform Desktop Viewer (Rust + Tauri v2)
- **Target OS:** Windows, Linux, and macOS.
- **Architecture:** Thin Rust wrapper (~100 lines) embedding the exact same Vite `dist/` bundle over native OS WebViews (WebView2, WebKitGTK, WKWebView) — zero duplicated UI or rendering logic.
- **Native integration:**
  - OS file association so double-clicking any `.emd` file opens EMD Viewer directly (leaving `.md` untouched for Obsidian/VS Code).
  - CLI launch support (`emd-viewer report.emd`), drag & drop, native Save dialogs for PDF / `.xlsx`, and OS locale detection.
  - Automated multi-platform builds via GitHub Actions matrix (`ubuntu`, `windows`, `macos`).

### 2. Zero-Backend Static Web Viewer (GitHub Pages / Cloudflare Pages)
- Deploy the static `dist/` bundle as a 100% client-side PWA so users on **iOS / iPadOS** or any machine without Node can open `.emd` / `.md` files locally in the browser with zero server uploads.

### 3. Android Release Signing & CI (If Distribution Expands)
- Optional signed `assembleRelease` workflow with a dedicated release keystore via GitHub Actions on `v*` tags so updates install seamlessly over previous versions across devices.
