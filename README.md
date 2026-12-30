# EMD — Enhanced Markdown Document (v0.2)

**Language:** English · [Español](README.es.md)

**One plain-text `.emd` file (Markdown inside) written by any AI. Three human-ready views (`Report` | `16:9 Slides` | `Spreadsheet Sheets`), interactive charts, clean editorial PDF printing, and live-formula Excel (`.xlsx`) export.**

EMD is an AI-first declarative standard layered on top of standard Markdown (CommonMark / GFM). Using the dedicated **`.emd`** extension keeps OS file associations clean (double-click `.emd` → EMD Viewer, leaving `.md` untouched for Obsidian/VS Code), while EMD Viewer also opens conventional `.md` files seamlessly. Any AI writes purely declarative data and structure — zero HTML/CSS/JS, zero hand-calculated totals — and the viewer renders interactive charts, parametric models, presentations, theme switching, and print-ready output automatically.

---

## What's Inside

| Component | Path | Description |
|---|---|---|
| **Standard Specification** | [`SPEC.md`](SPEC.md) | Complete EMD v0.2 specification (frontmatter, `emd-*` blocks, formulas, fail-closed validation, themes, print contract). |
| **AI Agent Skill** | [`skill/emd-reports/SKILL.md`](skill/emd-reports/SKILL.md) | Drop-in Agent Skill for Antigravity, Hermes, Claude Code, Codex, Cursor, and OpenCode. |
| **Quick AI Prompt (copy-paste)** | [`AI-SKILL.md`](AI-SKILL.md) | Compact authoring guide to paste into ChatGPT, Claude.ai, or Gemini web instructions. |
| **Core Engine, CLI & Exporters** | [`src/core/`](src/core/) · [`src/cli/`](src/cli/) | Dual YAML/JSON parser, zero-`eval` formula engine, fail-closed CLI validator, Chromium PDF exporter, and live-formula Excel (`.xlsx`) exporter (`ExcelJS`). |
| **Web / Desktop Viewer** | [`src/`](src/) | React + Vite + ECharts SVG + TanStack Table viewer with `Report`, `Slides`, and `Sheets` views, 3 editorial themes, and automatic **English / Spanish** UI matching the user's device language. |
| **Native Android Viewer (APK)** | [`android/`](android/) | 100% offline Android app (`EMD Viewer`) with automatic EN/ES device localization, Share Sheet integration, default `.emd` / `.md` viewer support, native print, `.emd`/`.md`/`.xlsx` sharing, and edge-to-edge landscape fullscreen slides. |
| **Demo Examples** | [`examples/`](examples/) | 3 synthetic `.emd` documents (multi-site P&L, parametric scenario model + 16:9 deck, and With/No Costs travel itinerary). |
| **Roadmap** | [`ROADMAP.md`](ROADMAP.md) | Planned next steps: lightweight Rust + Tauri v2 desktop viewer (Windows/Linux/macOS) and zero-backend static web viewer. |

---

## Key Capabilities

- **Zero HTML/CSS/JS inside documents**: AIs declare only data (`emd-dataset`), movable assumptions (`emd-scenario`), and semantic blocks (`emd-kpi`, `emd-table`, `emd-chart`, `emd-callout`, `emd-slides`).
- **Zero hand-calculated totals**: Column `formula` and row `_rowFormula` expressions are evaluated deterministically (`SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`).
- **Live Scenario Modeling (`emd-scenario`)**: Interactive sliders, case presets (`Conservative` / `Base` / `Optimistic`), and an automatic *"How much is each lever worth?"* one-at-a-time sensitivity panel.
- **Dedicated `.emd` extension + narrative-first layout**: `.emd` distinguishes enhanced reports from plain `.md` notes at the OS level (with GitHub Markdown syntax highlighting via `.gitattributes`), and placing `emd-dataset` blocks at the bottom keeps the executive narrative readable first even in plain text.
- **Three Views from One `.emd` File**:
  - **Report**: Editorial reading layout with responsive vector SVG charts, smart auto-fit tables, search, and sorting.
  - **16:9 Slides**: Curated (`emd-slides`) or auto-generated presentation deck with speaker notes and fullscreen mode.
  - **Sheets**: Excel-like workbook view with per-dataset tabs, `fx` formula bar, and an editable `Assumptions` sheet.
- **Single-Source `With costs ↔ No costs` Twins**: Tag sensitive columns, rows, KPIs, or charts with `visibility: cost` to hide pricing in one click or on CLI export (`--hide-costs`).
- **Deterministic Editorial PDF**: Automatic mixed portrait + landscape (`orientation: landscape` for wide tables) and widescreen 16:9 slide PDF (`297mm × 167mm`).
- **Real `.xlsx` Export**: Generates an Excel workbook with a dedicated `Assumptions` sheet and live formulas (`=B2-C2`, `=SUM(...)`, `Assumptions!$B$...`).
- **Conventional Markdown Support**: Opening any plain `.md` file without EMD frontmatter renders cleanly with `0` errors as a *Conventional Markdown article* (responsive GFM tables, `#anchor` and Obsidian `[[#Section]]` TOC navigation, plus a raw source viewer).
- **Bilingual UI (English & Spanish)**: Automatically follows the user's browser or Android device language (`es*` → Spanish, default → English), with an optional manual override in the menu.
- **3 Built-in Editorial Themes**: `quiet-luxury`, `executive-slate`, and `editorial-warm`.

---

## Quick Start (Web / CLI)

Requires **Node.js 20+** (and Chrome/Chromium installed if you use CLI PDF export).

```bash
git clone https://github.com/ricardoespinobon/emd.git
cd emd
npm install
```

### Core Commands

```bash
# 1. Run core engine self-tests (formulas, scenarios, validation, i18n)
npm test

# 2. Validate an EMD file (fail-closed: exits non-zero on errors)
npm run validate -- examples/Horizon_Hotel_Levers_Model_2027.emd

# 3. Build the viewer and start the local server at http://127.0.0.1:4174
npm run build
npm run serve

# 4. Export editorial PDF (automatic portrait + landscape)
npm run export:pdf -- examples/Solis_Group_PnL_2026-11.emd out/solis_report.pdf --mode=report --theme=quiet-luxury

# 5. Export 16:9 widescreen presentation PDF
npm run export:pdf -- examples/Horizon_Hotel_Levers_Model_2027.emd out/horizon_slides.pdf --mode=deck --theme=executive-slate

# 6. Export No-Costs twin PDF (hides visibility: cost blocks/columns)
npm run export:pdf -- examples/Executive_Travel_Itinerary_Demo.emd out/itinerary_no_costs.pdf --theme=editorial-warm --hide-costs

# 7. Export Excel (.xlsx) with Assumptions sheet and live formulas
npm run export:xlsx -- examples/Horizon_Hotel_Levers_Model_2027.emd out/horizon_model.xlsx
```

---

## Teaching Your AIs to Write EMD

### Option A — Agent Skills (Recommended)
Works with **Antigravity, Hermes, Claude Code, Codex, Cursor, and OpenCode**. Copy `skill/emd-reports` into your agent's skills directory:

```bash
cp -r skill/emd-reports ~/.agents/skills/emd-reports
```

Then simply ask your agent: *"Generate this analysis as an EMD report"*.

### Option B — ChatGPT, Claude.ai, or Gemini Web
1. Open [`AI-SKILL.md`](AI-SKILL.md) and copy its contents.
2. Paste it into your **Project Instructions / Custom Instructions / Gem** (or at the start of a chat).
3. Ask for a report, financial model, or deck and request a single `.emd` file in EMD v0.2 format.

---

## Android Viewer (`EMD Viewer`)

### Download the Prebuilt APK
Grab the latest APK (`EMD-Viewer-v0.2.7.apk`) from **[GitHub Releases](https://github.com/ricardoespinobon/emd/releases/latest)** and install it on Android 8.0 (API 26) or newer.

**Highlights:**
- 100% offline, zero telemetry, and zero bundled sample reports inside the APK.
- Automatically displays in **English or Spanish** matching your Android device language (with an `Auto / English / Español` option in the menu).
- Appears in Android's **Share Sheet** and can be set as your **default viewer for `.emd` and `.md` files**.
- Bottom navigation bar built for punch-hole cameras and gesture navigation.
- Native **Print / Save PDF**, **Share `.emd`/`.md` or `.xlsx`**, **3 Themes**, **Reading Size**, **Source Code viewer**, and true edge-to-edge **Landscape Fullscreen Slides**.

### Build the APK from Source

Requires **Node.js 20+**, **Java 17 or 21**, and the **Android SDK** (`ANDROID_HOME` with `platforms;android-35` and `build-tools;35.0.0`).

```bash
export ANDROID_HOME=/path/to/your/Android/Sdk
./scripts/build-apk.sh
```

The built APK is written to `out/EMD-Viewer-v0.2.7.apk`.

---

## Included Examples

| File | Showcases | Theme |
|---|---|---|
| [`examples/Solis_Group_PnL_2026-11.emd`](examples/Solis_Group_PnL_2026-11.emd) | Multi-site P&L with column/row formulas, wide `landscape` table, `bar` + `horizontal_bar` charts, KPIs, and auto-generated slides. | `quiet-luxury` |
| [`examples/Horizon_Hotel_Levers_Model_2027.emd`](examples/Horizon_Hotel_Levers_Model_2027.emd) | Parametric model with 5 live levers (`emd-scenario`), 3 cases, sensitivity table (*"How much is each lever worth?"*), and curated 16:9 `emd-slides`. | `executive-slate` |
| [`examples/Executive_Travel_Itinerary_Demo.emd`](examples/Executive_Travel_Itinerary_Demo.emd) | Single-file **`With costs ↔ No costs`** toggle (`visibility: cost`) preserving schedules, confirmation codes, and perks. | `editorial-warm` |

---

## Repository Layout

```text
emd/
├── README.md                   # Main documentation (English)
├── README.es.md                # Documentación en español
├── ROADMAP.md                  # Planned desktop (Rust/Tauri v2) & static web viewer
├── SPEC.md                     # Formal EMD v0.2 specification
├── AI-SKILL.md                 # Compact copy-paste authoring guide for web AIs
├── skill/emd-reports/SKILL.md  # Installable Agent Skill
├── examples/                   # Synthetic EMD v0.2 demo documents
├── src/
│   ├── core/                   # Parser, safe formula engine, i18n (EN/ES), XLSX exporter, selftest
│   ├── cli/                    # validate, export-pdf (Chromium), export-xlsx
│   ├── server/                 # Local-first viewer server
│   ├── components/             # DocumentView, DeckView, WorkbookView, Chart, Table, ScenarioPanel
│   └── styles/                 # Theme tokens and screen/print stylesheets
├── android/                    # Native Gradle/Android project (EN/ES strings, offline WebView, Print, Share)
└── scripts/build-apk.sh        # Reproducible Web + Android APK build script
```

---

## License

Released under the [MIT License](LICENSE).
