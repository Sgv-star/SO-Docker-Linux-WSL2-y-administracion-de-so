#!/usr/bin/env bash
# Arranque guiado del entorno multicontenedor.
#
#   ./contenedor/iniciar.sh          -> crea .env y levanta todos los servicios
#   ./contenedor/iniciar.sh down     -> detiene y elimina los contenedores
#   ./contenedor/iniciar.sh logs     -> sigue los logs de todos los servicios
#
# Si al ejecutarlo aparece "Permission denied", falta el bit de ejecucion.
# Solucion:  chmod +x contenedor/iniciar.sh
# Alternativa sin cambiar permisos:  bash contenedor/iniciar.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ/contenedor"

ACCION="${1:-up}"

# Verificar que Docker responde antes de nada.
if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker no responde." >&2
  echo "  - En WSL2: sudo service docker start" >&2
  echo "  - Comprueba que tu usuario esta en el grupo docker: groups | grep docker" >&2
  exit 1
fi

case "$ACCION" in
  down)
    docker compose down
    echo "Entorno detenido."
    exit 0
    ;;
  logs)
    docker compose logs -f
    exit 0
    ;;
  up) ;;
  *)
    echo "Uso: $0 [up|down|logs]" >&2
    exit 2
    ;;
esac

# Crear .env a partir de la plantilla la primera vez.
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "Creado contenedor/.env desde .env.example (cambia las contrasenas si quieres)."
fi

echo "Construyendo y levantando servicios..."
docker compose up -d --build

echo "Esperando a que los servicios esten listos..."
for _ in $(seq 1 60); do
  SALUD="$(docker inspect --format '{{.State.Health.Status}}' monitor 2>/dev/null || echo starting)"
  if [ "$SALUD" = "healthy" ]; then
    break
  fi
  sleep 2
done

echo
docker compose ps
echo
echo "Panel del monitor : http://localhost:8080"
echo "API Node          : http://localhost:3000/api"
echo "pgAdmin           : http://localhost:5050"
echo "Jupyter Lab       : http://localhost:8888"
echo
echo "Comprobar el panel: curl -s http://localhost:8080/api/salud"
