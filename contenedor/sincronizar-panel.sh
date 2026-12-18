#!/usr/bin/env bash
# Sincroniza el panel estatico desde "contenedor/monitor/static" hacia "contenedor/web/".
#
# Nginx sirve la copia de "web/" para no mezclar el panel con el codigo Python.
# Edita siempre "monitor/static" y ejecuta este script tras los cambios:
#   ./contenedor/sincronizar-panel.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")" && pwd)"
ORIGEN="$RAIZ/monitor/static"
DESTINO="$RAIZ/web"

for archivo in index.html estilos.css app.js; do
  cp "$ORIGEN/$archivo" "$DESTINO/$archivo"
  echo "actualizado web/$archivo"
done

echo "Sincronizacion completada."
