# EMD — Enhanced Markdown Document (v0.2)

**Idioma:** [English](README.md) · Español

**Un solo archivo `.emd` (texto plano Markdown por dentro) escrito por cualquier AI. Tres vistas para humanos (`Reporte` | `Slides 16:9` | `Hojas tipo Excel`), gráficas interactivas, impresión PDF editorial limpia y exportación a Excel (`.xlsx`) con fórmulas vivas.**

EMD es un estándar declarativo sobre Markdown común (CommonMark / GFM). Usar la extensión propia **`.emd`** mantiene limpia la asociación de archivos en el sistema operativo (doble clic en `.emd` abre **EMD Viewer** sin quitarle `.md` a Obsidian o VS Code), mientras el visor sigue abriendo `.md` convencionales sin problemas. Cualquier AI produce solo datos y estructura declarativa — sin HTML embebido ni aritmética manual — y el visor renderiza gráficas interactivas, escenarios, temas y salida lista para imprimir.

---

## ¿Qué incluye este repositorio?

| Componente | Ruta | Descripción |
|---|---|---|
| **Especificación del estándar** | [`SPEC.md`](SPEC.md) | Contrato técnico completo de EMD v0.2 (frontmatter, bloques `emd-*`, fórmulas, validación, temas, impresión). |
| **Skill para agentes AI** | [`skill/emd-reports/SKILL.md`](skill/emd-reports/SKILL.md) | Skill estándar listo para instalar en Antigravity, Hermes, Claude Code, Codex, Cursor u OpenCode. |
| **Guía rápida (copy-paste)** | [`AI-SKILL.md`](AI-SKILL.md) | Versión compacta para pegar en instrucciones de ChatGPT, Claude.ai o Gemini web. |
| **Motor + Validador + Exportadores** | [`src/core/`](src/core/) · [`src/cli/`](src/cli/) | Parser dual YAML/JSON, evaluador seguro de fórmulas sin `eval`, validador CLI falla-cerrado, exportador PDF (Chromium) y Excel `.xlsx` con fórmulas reales (`ExcelJS`). |
| **Visor Web / Desktop** | [`src/`](src/) | Aplicación React + Vite + ECharts SVG + TanStack Table con vistas `Reporte`, `Slides` y `Hojas`, 3 temas e interfaz bilingüe automática **Inglés / Español** según el idioma del dispositivo. |
| **Visor Nativo Android (APK)** | [`android/`](android/) | App Android (`EMD Viewer`) 100% offline con idioma automático EN/ES del dispositivo, soporte de Share Sheet, visor por defecto de `.emd` y `.md`, impresión nativa, compartir `.emd`/`.md`/`.xlsx`, pantalla completa horizontal en slides y lectura de Markdown convencional. |
| **Ejemplos listos para abrir** | [`examples/`](examples/) | 3 archivos `.emd` demostrativos sintéticos (P&L multi-sede, modelo paramétrico con palancas + slides 16:9, e itinerario Con/Sin costos). |
| **Roadmap** | [`ROADMAP.md`](ROADMAP.md) | Siguientes pasos planeados: visor de escritorio liviano en Rust + Tauri v2 (Windows/Linux/macOS) y visor web estático sin servidor. |

---

## Capacidades principales

- **Cero HTML/CSS/JS en los documentos**: la AI declara solo datos (`emd-dataset`), supuestos (`emd-scenario`) y bloques semánticos (`emd-kpi`, `emd-table`, `emd-chart`, `emd-callout`, `emd-slides`).
- **Cero totales calculados a mano**: el motor evalúa `formula` (por columna) y `_rowFormula` (por fila) de forma determinista con `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`.
- **Simulación de escenarios en vivo (`emd-scenario`)**: sliders, casos predefinidos (`Conservador` / `Base` / `Optimista`) y panel automático *"¿Cuánto vale cada palanca?"* con análisis de sensibilidad individual (OAT).
- **Extensión propia `.emd` + narrativa primero**: `.emd` distingue reportes enriquecidos de notas `.md` comunes a nivel de sistema operativo (con resaltado Markdown en GitHub vía `.gitattributes`), y colocar los bloques `emd-dataset` al final hace que el resumen ejecutivo se lea primero incluso en texto plano.
- **Tres vistas desde un mismo `.emd`**:
  - **Reporte**: lectura editorial con gráficas SVG interactivas, tablas con ajuste inteligente de columnas y búsqueda/ordenamiento.
  - **Slides 16:9**: presentación curada (`emd-slides`) o autogenerada, notas del ponente y modo pantalla completa horizontal.
  - **Hojas**: vista tipo hoja de cálculo con pestañas por dataset, barra de fórmulas `fx` y hoja `Supuestos` editable.
- **Versiones gemelas `Con costos ↔ Sin costos`**: marca columnas, filas, KPIs o gráficas con `visibility: cost` para ocultar precios en un clic o al exportar (`--hide-costs`).
- **Impresión PDF editorial determinista**: mezcla automática de páginas verticales y horizontales (`orientation: landscape` para tablas anchas) y modo presentación 16:9 (`297mm × 167mm`).
- **Exportación `.xlsx` real**: genera un libro Excel con hoja `Assumptions` / `Supuestos` y fórmulas nativas (`=B2-C2`, `=SUM(...)`).
- **Compatible con Markdown convencional**: abrir cualquier `.md` común sin frontmatter EMD no arroja errores; se muestra como *Artículo Markdown convencional* con índice navegable (`#anclas` y `[[#Secciones]]` de Obsidian), tablas responsivas y visor de código fuente.
- **Interfaz bilingüe (Inglés y Español)**: detecta automáticamente el idioma del navegador o del dispositivo Android (`es*` → Español, resto → Inglés), con selector manual opcional en el menú.
- **3 temas editoriales incluidos**: `quiet-luxury`, `executive-slate` y `editorial-warm`.

---

## Instalación rápida (Web / CLI)

Requiere **Node.js 20+** (y Chrome/Chromium instalado si deseas exportar PDF desde CLI).

```bash
git clone https://github.com/ricardoespinobon/emd.git
cd emd
npm install
```

### Comandos principales

```bash
# 1. Ejecutar pruebas automáticas del motor (fórmulas, escenarios, validación, i18n)
npm test

# 2. Validar un archivo .emd (falla-cerrado: exit code != 0 si hay errores)
npm run validate -- examples/Horizon_Hotel_Levers_Model_2027.emd

# 3. Compilar el visor y abrir el servidor local en http://127.0.0.1:4174
npm run build
npm run serve

# 4. Exportar PDF editorial (vertical + horizontal automático; añade --lang=es para pies en español)
npm run export:pdf -- examples/Solis_Group_PnL_2026-11.emd out/solis_reporte.pdf --mode=report --theme=quiet-luxury --lang=es

# 5. Exportar PDF Presentación 16:9 widescreen
npm run export:pdf -- examples/Horizon_Hotel_Levers_Model_2027.emd out/horizon_slides.pdf --mode=deck --theme=executive-slate --lang=es

# 6. Exportar versión gemela Sin Costos (oculta visibility: cost)
npm run export:pdf -- examples/Executive_Travel_Itinerary_Demo.emd out/itinerario_sin_costos.pdf --theme=editorial-warm --hide-costs --lang=es

# 7. Exportar Excel (.xlsx) con hoja Supuestos y fórmulas vivas
npm run export:xlsx -- examples/Horizon_Hotel_Levers_Model_2027.emd out/horizon_modelo.xlsx --lang=es
```

---

## Cómo dar este estándar a tus AIs

### Opción A — Agentes con soporte de Agent Skills (recomendado)
Compatible con **Antigravity, Hermes, Claude Code, Codex, Cursor y OpenCode**. Copia la carpeta `skill/emd-reports` en el directorio de skills de tu agente:

```bash
cp -r skill/emd-reports ~/.agents/skills/emd-reports
```

A partir de ese momento basta pedirle al agente: *"Genera este análisis en formato EMD"*.

### Opción B — ChatGPT, Claude.ai o Gemini web
1. Abre [`AI-SKILL.md`](AI-SKILL.md) y copia su contenido completo.
2. Pégalo en las **Instrucciones del Proyecto / Custom Instructions / Gem** (o al inicio de tu conversación).
3. Pide tu reporte, modelo con palancas o presentación indicando que entregue un único archivo `.emd` en formato EMD v0.2.

---

## Visor Android (`EMD Viewer`)

### Instalar el APK listo para usar
Descarga el último APK (`EMD-Viewer-v0.2.8.apk`) desde **[GitHub Releases](https://github.com/ricardoespinobon/emd/releases/latest)** e instálalo en tu dispositivo Android (Android 8.0 / API 26 o superior).

**Funciones en Android:**
- 100% offline, sin telemetría y sin reportes precargados en el paquete.
- Interfaz automática en **Español o Inglés** según el idioma de tu dispositivo Android (con opción `Auto / English / Español` en el menú).
- Registrado como opción en el **Share Sheet** de Android y elegible como **visor por defecto para archivos `.emd` y `.md`**.
- Barra inferior ergonómica adaptada a cámaras perforadas y gestos de navegación.
- **Imprimir** vía Android Print Manager (o guardar como PDF nativo), **Compartir** como `.emd`/`.md` o `.xlsx`, **Cambiar tema**, ajustar **Tamaño de lectura** y **Ver código fuente**.
- Vista **Slides** con botón **Pantalla completa** en horizontal real de borde a borde.

### Compilar el APK desde el código fuente

Requisitos: **Node.js 20+**, **Java 17 o 21** y **Android SDK** (`ANDROID_HOME` configurado con `platforms;android-35` y `build-tools;35.0.0`).

```bash
export ANDROID_HOME=/ruta/a/tu/Android/Sdk
./scripts/build-apk.sh
```

El APK compilado se genera en `out/EMD-Viewer-v0.2.8.apk`.

---

## Ejemplos incluidos

| Archivo | Qué demuestra | Tema |
|---|---|---|
| [`examples/Solis_Group_PnL_2026-11.emd`](examples/Solis_Group_PnL_2026-11.emd) | P&L multi-sede con fórmulas en columna y fila, tabla ancha `landscape`, gráficas `bar` + `horizontal_bar`, KPIs y auto-slides. | `quiet-luxury` |
| [`examples/Horizon_Hotel_Levers_Model_2027.emd`](examples/Horizon_Hotel_Levers_Model_2027.emd) | Modelo paramétrico con 5 palancas vivas (`emd-scenario`), 3 casos, sensibilidad *"¿Cuánto vale cada palanca?"* y presentación curada 16:9 (`emd-slides`). | `executive-slate` |
| [`examples/Executive_Travel_Itinerary_Demo.emd`](examples/Executive_Travel_Itinerary_Demo.emd) | Variante única **`Con costos ↔ Sin costos`** (`visibility: cost`) en un mismo `.emd` conservando beneficios y confirmaciones. | `editorial-warm` |

---

## Licencia

Distribuido bajo licencia [MIT](LICENSE).
