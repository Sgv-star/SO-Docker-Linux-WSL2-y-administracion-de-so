# Informe técnico IEEE (E4) — Actividad 2

Artículo en formato IEEE (dos columnas, Times New Roman, abstract de 232 palabras, secciones I–VI + apéndice y 10 referencias) de **8 páginas**.

- `Informe-IEEE-Actividad2.pdf` — artículo final.
- `informe_ieee.html` — fuente del artículo (HTML+Times, columnas CSS); se renderiza a PDF con Chrome headless.
- `capturas/` — copias de las 11 figuras usadas (tomadas del anexo de evidencias E5, `docs/evidencias/E5-actividad2/capturas/`).

## Contenido

| Sección | Resumen |
|---|---|
| Abstract / Palabras clave | 232 palabras; síntesis de metodología y resultados. |
| I. Introducción | Contexto, problema, objetivos, aportaciones y organización. |
| II. Marco teórico | Planificación CFS y nice, memoria virtual/swap, cgroups v2, Docker, WSL2 y herramientas de monitoreo (htop, vmstat, iostat, docker stats, pg_stat_activity). |
| III. Metodología | Entorno (Tabla I, 7 servicios), mecanismos de estrés (Tabla II), escenarios S0–S4 (Tabla III), procedimiento de captura y limitaciones. |
| IV. Resultados | S0 reposo (Fig. 1); S1 Actividad 1 (Tabla IV, Fig. 2a/2b); S2 entrenamiento (Tabla V, Fig. 3–5); S3 simultáneo (Tabla VI, Fig. 6–7, vmstat 60 muestras); S4 optimización y recuperación (Tabla VII, Fig. 8–10). |
| V. Análisis | Tabla VIII (causa → recurso → métrica → decisión), cuellos de botella, efectividad de las decisiones de gestión y limitaciones. |
| VI. Conclusiones | Aprendizajes y trabajo futuro. |
| Referencias | 10 referencias en formato IEEE. |
| Apéndice A | Comandos de reproducción. |

## Fuente de los datos

Todos los valores provienen de `docs/evidencias/E5-actividad2/txt/` (capturas E5 del 17-12-2026): `vmstat_estres.txt`, `02-act1-*-metricas.json`, `02-act1-*-htop.txt`, `03-act2-*`, `04-sim-*`, `06-opt-*`.

## Regenerar el PDF

Requisitos: Python con Playwright y Chrome instalado. Desde la carpeta `docs/informe-IEEE`:

```python
from pathlib import Path
from playwright.sync_api import sync_playwright
base = Path(__file__).parent if '__file__' in globals() else Path('.')
html = (base / 'informe_ieee.html').resolve().as_uri()
with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome')
    pg = br.new_page()
    pg.goto(html, wait_until='load')
    pg.pdf(path=str(base / 'Informe-IEEE-Actividad2.pdf'), format='Letter',
           print_background=True, display_header_footer=True,
           header_template='<div style="width:100%;font-family:Times New Roman;font-size:7.5pt;color:#555;text-align:right;padding:0 17mm;">Sistemas Operativos - Informe tecnico IEEE (E4), 2026-2 - Universidad del Valle Sede Tuluá</div>',
           footer_template='<div style="width:100%;font-family:Times New Roman;font-size:8pt;color:#333;text-align:center;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
           margin={'top': '16mm', 'bottom': '14mm', 'left': '17mm', 'right': '17mm'})
    br.close()
```

Nota: los datos que se citan en el informe son los de la corrida de evidencias E5 (escena 2 con 3 epochs, escenas 3 y 5 con 5 epochs).
