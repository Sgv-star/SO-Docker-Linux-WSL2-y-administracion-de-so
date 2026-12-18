# Evidencias E5 — Actividad 2 (Mini-proyecto de Sistemas Operativos)

Capturas de pantalla etiquetadas de **htop, vmstat, iostat y docker stats** tomadas en
cada escenario del miniproyecto, junto con `pg_stat_activity`, el panel de estrés y
JupyterLab, y todos los archivos `.txt` / `.json` generados durante la sesión.

- **PDF consolidado:** [`Evidencias-E5-Actividad2.pdf`](Evidencias-E5-Actividad2.pdf)
  (portada, índice de escenas, 112 capturas etiquetadas con pie de foto y fecha/comando,
  y anexo con el contenido íntegro de los 88 archivos `.txt`/`.json`).
- **Capturas por escena:** [`capturas/`](capturas/)
- **Texto de cada captura:** [`txt/`](txt/)

| Escena | Carpeta | Momento (guía §8.1) | Contenido |
| --- | --- | --- | --- |
| 0 | `escena-0-reposo/` | Escena 2 — estado inicial | `docker ps`, htop, docker stats, vmstat, iostat, pg_stat_activity, panel |
| 1 | `escena-1-actividad1-por-mecanismo/` | Escenas 3–4 — Activación Actividad 1 | HTTP Flood, Query Flood, Insert Flood y Lock Contention uno a uno: htop, docker stats, pg_stat_activity, panel y métricas JSON |
| 2 | `escena-2-actividad2-notebook/` | Escena 5 — Sólo notebook | JupyterLab con el entrenamiento y capturas a 30/90/150/210/270/330 s de htop, docker stats, vmstat, iostat; salida de la celda de entrenamiento y gráfica |
| 3 | `escena-3-simultaneo/` | Escena 6 — Ejecución simultánea ≥ 5 min | Capturas a 15/60/120/180/240/300 s (htop, docker stats, vmstat, iostat, pg_stat_activity, panel, JupyterLab) y `vmstat_estres.txt` (vmstat 2 60) |
| 4 | `escena-4-recuperacion/` | Escena 8 — Recuperación | 2 min tras detener ambas cargas |
| 5 | `escena-5-optimizacion/` | Escena 7 — Decisión de optimización | Estado antes, `renice -n 10 -p <PID>`, `docker update --cpus 1.0 jupyter` y estado después de cada decisión |
| 6 | `escena-6-recuperacion-final/` | Escena 8 — Recuperación final | 2 min tras revertir límites y detener cargas |

## Notas metodológicas

- Las capturas de terminal son la **salida real** de los comandos ejecutados en el
  entorno (WSL2 Ubuntu) renderizada en Chrome headless con xterm.js; las de
  JupyterLab y panel son páginas reales capturadas con Chromium headless.
- El notebook ejecutado es la **copia de trabajo** `Actividad 2/training_ai_model_evidencia.ipynb`
  (modelo reducido: `IMG_SIZE = 128`, capas densas 256, `num_workers = 0`; decisión de
  gestión §7.2 por la RAM disponible de la máquina). La escena 2 se capturó con
  `epochs = 3`; para la escena 3 (≥ 5 min de concurrencia) se amplió a `epochs = 5`,
  que es la versión que quedó ejecutada en el notebook entregado (Batch 48, Epoch 5
  completado, Loss promedio 2.3212). El notebook original
  `Actividad 2/training_ai_model.ipynb` no se modificó.
- El límite de memoria de 3 GiB del contenedor `jupyter` se aplicó en caliente con
  `docker update --memory 3g --memory-swap 3g jupyter` (guía §7.2) y no está fijado
  en `docker-compose.yml`; se reaplica tras reiniciar WSL.
- Las herramientas `htop` (3.4.1), `iostat` (sysstat 12.7.7) y `stress-ng` se instalaron
  sin sudo en `~/.local/opt` con wrappers en `~/.local/bin`.
