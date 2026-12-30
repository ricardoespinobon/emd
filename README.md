# EMD — Enhanced Markdown Document (v0.2)

**Un solo archivo `.md` escrito por cualquier AI. Tres vistas para humanos (`Reporte` | `Slides 16:9` | `Hojas tipo Excel`), gráficas interactivas, impresión PDF editorial limpia y exportación a Excel (`.xlsx`) con fórmulas vivas.**

EMD es un estándar declarativo sobre Markdown común (CommonMark / GFM) diseñado específicamente para flujos donde una AI (Claude, ChatGPT, Gemini, Hermes, Antigravity o pipelines ETL) produce los datos y la estructura, y el humano simplemente abre el `.md` para leer, explorar gráficas, simular escenarios, cambiar de tema, imprimir o compartir — sin HTML embebido ni aritmética manual propensa a errores.

---

## ¿Qué incluye este repositorio?

| Componente | Ruta | Descripción |
|---|---|---|
| **Especificación del estándar** | [`SPEC.md`](SPEC.md) | Contrato técnico completo de EMD v0.2 (frontmatter, bloques `emd-*`, fórmulas, validación, temas, impresión). |
| **Skill para agentes AI** | [`skill/emd-reports/SKILL.md`](skill/emd-reports/SKILL.md) | Skill estándar listo para instalar en Antigravity, Hermes, Claude Code, Codex, Cursor u OpenCode. |
| **Guía rápida (copy-paste)** | [`AI-SKILL.md`](AI-SKILL.md) | Versión compacta para pegar en instrucciones de ChatGPT, Claude.ai o Gemini web. |
| **Motor + Validador + Exportadores** | [`src/core/`](src/core/) · [`src/cli/`](src/cli/) | Parser dual YAML/JSON, evaluador seguro de fórmulas sin `eval`, validador CLI falla-cerrado, exportador PDF (Chromium) y Excel `.xlsx` con fórmulas reales (`ExcelJS`). |
| **Visor Web / Desktop** | [`src/`](src/) | Aplicación React + Vite + ECharts SVG + TanStack Table con vistas `Reporte`, `Slides` y `Hojas`, 3 temas y servidor local. |
| **Visor Nativo Android (APK)** | [`android/`](android/) | App Android (`EMD Viewer`) 100% offline con soporte de Share Sheet, visor por defecto de `.md`, impresión nativa, compartir `.md`/`.xlsx`, pantalla completa horizontal en slides y lectura de Markdown convencional. |
| **Ejemplos listos para abrir** | [`examples/`](examples/) | 3 archivos `.md` demostrativos (P&L multi-sede, modelo paramétrico con palancas + slides 16:9, e itinerario Con/Sin costos). |

---

## Capacidades principales

- **Cero HTML/CSS/JS en los documentos**: la AI declara solo datos (`emd-dataset`), supuestos (`emd-scenario`) y bloques semánticos (`emd-kpi`, `emd-table`, `emd-chart`, `emd-callout`, `emd-slides`).
- **Cero totales calculados a mano**: el motor evalúa `formula` (por columna) y `_rowFormula` (por fila) de forma determinista con `SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `IF`, `ABS`, `ROUND`.
- **Simulación de escenarios en vivo (`emd-scenario`)**: sliders, casos predefinidos (`Conservador` / `Base` / `Optimista`) y panel automático *"¿Cuánto vale cada palanca?"* con análisis de sensibilidad individual (OAT).
- **Tres vistas desde un mismo `.md`**:
  - **Reporte**: lectura editorial con gráficas SVG interactivas, tablas con ajuste inteligente de columnas y búsqueda/ordenamiento.
  - **Slides 16:9**: presentación curada (`emd-slides`) o autogenerada, notas del ponente y modo pantalla completa horizontal.
  - **Hojas**: vista tipo hoja de cálculo con pestañas por dataset, barra de fórmulas `fx` y hoja `Supuestos` editable.
- **Versiones gemelas `Con costos ↔ Sin costos`**: marca columnas, filas, KPIs o gráficas con `visibility: cost` para ocultar precios en un clic o al exportar (`--hide-costs`).
- **Impresión PDF editorial determinista**: mezcla automática de páginas verticales y horizontales (`orientation: landscape` para tablas anchas) y modo presentación 16:9 (`297mm × 167mm`).
- **Exportación `.xlsx` real**: genera un libro Excel con hoja `Supuestos` y fórmulas nativas (`=B2-C2`, `=SUM(...)`, `Supuestos!$B$...`) que se recalculan al abrir en Excel o LibreOffice.
- **Compatible con Markdown convencional**: abrir cualquier `.md` común sin frontmatter EMD no arroja errores; se muestra como *Artículo Markdown convencional* con índice navegable (`#anclas` y `[[#Secciones]]` de Obsidian), tablas responsivas y visor de código fuente.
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
# 1. Ejecutar pruebas automáticas del motor (fórmulas, escenarios, validación)
npm test

# 2. Validar un archivo .md (falla-cerrado: exit code != 0 si hay errores)
npm run validate -- examples/Modelo_Palancas_Hotel_Horizonte_2027.md

# 3. Compilar el visor y abrir el servidor local en http://127.0.0.1:4174
npm run build
npm run serve

# 4. Exportar PDF editorial (vertical + horizontal automático)
npm run export:pdf -- examples/Estado_Resultados_Grupo_Solis_2026-11.md out/solis_reporte.pdf --mode=report --theme=quiet-luxury

# 5. Exportar PDF Presentación 16:9 widescreen
npm run export:pdf -- examples/Modelo_Palancas_Hotel_Horizonte_2027.md out/horizonte_slides.pdf --mode=deck --theme=executive-slate

# 6. Exportar versión gemela Sin Costos (oculta visibility: cost)
npm run export:pdf -- examples/Itinerario_Viaje_Ejemplo.md out/viaje_sin_costos.pdf --theme=editorial-warm --hide-costs

# 7. Exportar Excel (.xlsx) con hoja Supuestos y fórmulas vivas
npm run export:xlsx -- examples/Modelo_Palancas_Hotel_Horizonte_2027.md out/horizonte_modelo.xlsx
```

---

## Cómo dar este estándar a tus AIs

### Opción A — Agentes con soporte de Agent Skills (recomendado)
Compatible con **Antigravity, Hermes, Claude Code, Codex, Cursor y OpenCode**. Copia la carpeta `skill/emd-reports` en el directorio de skills de tu agente:

```bash
# Ejemplo genérico (ajusta la ruta según tu agente)
cp -r skill/emd-reports ~/.agents/skills/emd-reports
```

A partir de ese momento basta pedirle al agente: *"Genera este análisis en formato EMD"*.

### Opción B — ChatGPT, Claude.ai o Gemini web
1. Abre [`AI-SKILL.md`](AI-SKILL.md) y copia su contenido completo.
2. Pégalo en las **Instrucciones del Proyecto / Custom Instructions / Gem** (o al inicio de tu conversación).
3. Pide tu reporte, modelo con palancas o presentación indicando que entregue un único bloque/archivo `.md` en formato EMD v0.2.

---

## Visor Android (`EMD Viewer`)

### Instalar el APK listo para usar
Descarga el último APK (`EMD-Viewer-v0.2.5.apk`) desde la sección **[Releases](https://github.com/ricardoespinobon/emd/releases)** de este repositorio e instálalo en tu dispositivo Android (Android 8.0 / API 26 o superior).

**Funciones en Android:**
- 100% offline, sin telemetría y sin reportes precargados en el paquete.
- Registrado como opción en el **Share Sheet** de Android y elegible como **visor por defecto para archivos `.md`**.
- Barra inferior ergonómica adaptada a cámaras perforadas y gestos de navegación.
- **Imprimir** vía Android Print Manager (o guardar como PDF nativo), **Compartir** como `.md` o `.xlsx`, **Cambiar tema**, ajustar **Tamaño de texto** y **Ver código fuente**.
- Vista **Slides** con botón **Pantalla completa** en horizontal real de borde a borde.

### Compilar el APK desde el código fuente

Requisitos: **Node.js 20+**, **Java 17 o 21** y **Android SDK** (`ANDROID_HOME` configurado con `platforms;android-35` y `build-tools;35.0.0`).

```bash
export ANDROID_HOME=/ruta/a/tu/Android/Sdk
./scripts/build-apk.sh
```

El APK compilado se genera en `out/EMD-Viewer-v0.2.5.apk`.

---

## Ejemplos incluidos

| Archivo | Qué demuestra | Tema |
|---|---|---|
| [`examples/Estado_Resultados_Grupo_Solis_2026-11.md`](examples/Estado_Resultados_Grupo_Solis_2026-11.md) | P&L multi-sede con fórmulas en columna y fila, tabla ancha `landscape`, gráficas `bar` + `horizontal_bar`, KPIs y auto-slides. | `quiet-luxury` |
| [`examples/Modelo_Palancas_Hotel_Horizonte_2027.md`](examples/Modelo_Palancas_Hotel_Horizonte_2027.md) | Modelo paramétrico con 5 palancas vivas (`emd-scenario`), 3 casos, sensibilidad *"¿Cuánto vale cada palanca?"* y presentación curada 16:9 (`emd-slides`). | `executive-slate` |
| [`examples/Itinerario_Viaje_Ejemplo.md`](examples/Itinerario_Viaje_Ejemplo.md) | Variante única **`Con costos ↔ Sin costos`** (`visibility: cost`) en un mismo `.md` conservando beneficios y confirmaciones. | `editorial-warm` |

---

## Arquitectura del proyecto

```text
emd/
├── SPEC.md                     # Especificación formal EMD v0.2
├── AI-SKILL.md                 # Guía compacta copy-paste para AIs web
├── skill/emd-reports/SKILL.md  # Agent Skill instalable
├── examples/                   # Documentos EMD v0.2 demostrativos
├── src/
│   ├── core/                   # Parser YAML/JSON, motor de fórmulas, exportador XLSX, selftest
│   ├── cli/                    # validate, export-pdf (Chromium), export-xlsx
│   ├── server/                 # Servidor local-first del visor
│   ├── components/             # DocumentView, DeckView, WorkbookView, Chart, Table, ScenarioPanel
│   └── styles/                 # Tokens de tema y hojas de estilo pantalla/impresión
├── android/                    # Proyecto Gradle/Android nativo (WebView offline + Print + Share)
└── scripts/build-apk.sh        # Script reproducible de compilación Web + APK
```

---

## Licencia

Distribuido bajo licencia [MIT](LICENSE).
