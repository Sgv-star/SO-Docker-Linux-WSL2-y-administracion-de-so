#!/usr/bin/env bash
# Flujo de trabajo local (sin Docker)
#   ./iniciar.sh          -> crea un entorno virtual, instala dependencias y arranca
#   PORT=8000 ./iniciar.sh
#
# Si aparece "Permission denied":  chmod +x iniciar.sh   (o  bash iniciar.sh)
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 no esta instalado. Instalalo con: sudo apt install python3" >&2
  exit 1
fi

# Evita que dos ejecuciones simultaneas se destruyan el entorno entre si.
BLOQUEO=".venv.bloqueo"
if ! mkdir "$BLOQUEO" 2>/dev/null; then
  echo "ERROR: otra ejecucion de iniciar.sh esta en curso." >&2
  echo "  Si no es asi, borra la carpeta $BLOQUEO y reintenta." >&2
  exit 1
fi
trap 'rmdir "$BLOQUEO" 2>/dev/null || true' EXIT

# Crear el entorno virtual si no existe. Si el modulo venv del sistema esta
# incompleto (habitual en Ubuntu sin python3-venv), se intenta virtualenv.
if [ ! -x ".venv/bin/python" ]; then
  echo "Creando entorno virtual..."
  rm -rf .venv
  if ! python3 -m venv .venv >/dev/null 2>&1; then
    echo "El modulo venv del sistema no esta disponible; probando virtualenv..."
    # Solo se instala si no esta ya presente: evita una descarga en cada arranque.
    python3 -m virtualenv --version >/dev/null 2>&1 \
      || python3 -m pip install --quiet --user --break-system-packages virtualenv >/dev/null 2>&1 \
      || true
    if ! python3 -m virtualenv -q .venv >/dev/null 2>&1; then
      echo "ERROR: no se pudo crear el entorno virtual." >&2
      echo "  Con sudo:  sudo apt install python3-venv python3-pip" >&2
      echo "  Sin sudo:  python3 -m pip install --user --break-system-packages virtualenv" >&2
      exit 1
    fi
  fi
fi

. .venv/bin/activate
pip install --quiet -r requirements.txt

export PORT="${PORT:-5000}"

# Aviso claro si el puerto ya esta ocupado por otro proceso.
if command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  echo "ERROR: el puerto ${PORT} ya esta en uso." >&2
  echo "  Deten el otro proceso o usa: PORT=8000 ./iniciar.sh" >&2
  exit 1
fi

echo "Monitor disponible en http://localhost:${PORT}"
echo "Copia esa direccion en el navegador. Deten con Ctrl+C."

# Se libera el bloqueo antes de ceder el control a Flask: `exec` sustituye este
# proceso y el trap EXIT no llegaria a ejecutarse.
rmdir "$BLOQUEO" 2>/dev/null || true
trap - EXIT
exec python app.py
