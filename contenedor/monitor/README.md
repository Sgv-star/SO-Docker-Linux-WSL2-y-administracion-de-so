# Monitor de Recursos del SO

Aplicación web para monitorear en tiempo real los recursos del sistema operativo
**Linux / WSL2 (Ubuntu)**: CPU, memoria, disco, red y procesos principales.

Desarrollo siguiendo la sección **2** de `docs/guias/Configuracion entorno.pdf`:
backend en Python con frontend amigable.

## Arquitectura

```
Navegador  →  Nginx (puerto 8080)  ─┬─  /        → static/ (HTML, CSS, JS)
                                    └─  /api/*   → Flask :5000 (psutil)
```

- **Backend:** Flask + `psutil`, expone `/api/metricas`, `/api/procesos` y `/api/salud`.
- **Frontend:** HTML/CSS/JS sin dependencias; gráficos dibujados en `<canvas>` y
  actualización cada 2 segundos.

## Modos de monitoreo

El backend detecta automáticamente qué está midiendo y lo reporta en
`sistema.modo` y en el panel (campo **Modo**):

| Modo         | Cuándo                                       | Qué mide                                                   |
| ------------ | -------------------------------------------- | ---------------------------------------------------------- |
| `host`       | Contenedor con `--pid=host` y `/` en `/host` | La distro **Ubuntu de WSL**: disco real, procesos y uptime |
| `contenedor` | Contenedor aislado                           | El namespace propio (RAM/CPU del contenedor)               |
| `local`      | `python app.py` sobre el Linux/WSL anfitrión | El sistema local                                           |

**Importante:** dentro de un contenedor aislado el monitor ve la memoria y CPU
*del contenedor*. Para monitorear WSL se usa el modo `host`, que es el que
configura `contenedor/docker-compose.yml` (el compose vive en `contenedor/`, junto al resto de servicios).

### Cómo funciona el modo host

- `pid: host` → `psutil` lista los procesos de todo el WSL, no solo los del contenedor.
- `- /:/host:ro` → acceso de solo lectura al sistema de archivos del host:
  `/host/etc/os-release` da la distro (`Ubuntu 26.04.1 LTS`) y `/host/proc/uptime`
  el tiempo encendido real.
- La variable `HOST_ROOT` (por defecto `/host`) define ese punto de montaje.

## Estructura

```
monitor/
├── app.py            # Backend Flask (lectura de métricas con psutil)
├── static/
│   ├── index.html    # Panel
│   ├── estilos.css   # Tema oscuro responsive
│   └── app.js        # Consumo de la API y gráficos
├── requirements.txt  # Flask y psutil (versiones fijas)
├── Dockerfile        # Imagen python:3.12-slim, usuario sin privilegios
├── nginx.conf        # Proxy inverso hacia el backend
└── iniciar.sh        # Ejecución local con virtualenv
```

## Ejecución local (sin Docker)

```bash
cd "monitor"
./iniciar.sh                 # http://localhost:5000
PORT=8000 ./iniciar.sh       # puerto personalizado
```

## Ejecución en el entorno de contenedores

Desde Ubuntu/WSL2, en la raíz del repositorio:

```bash
cd contenedor
cp .env.example .env          # opcional: ajustar credenciales
docker compose up -d --build
docker compose ps
```

- Panel: <http://localhost:8080>
- Monitor directo: <http://localhost:5000/api/metricas>
- Otros servicios: API <http://localhost:3000/api>, pgAdmin <http://localhost:5050>,
  Jupyter Lab <http://localhost:8888>, PostgreSQL `localhost:5432`.

La configuración del servicio `monitor` en `contenedor/docker-compose.yml` es:

```yaml
  monitor:
    build:
      context: "./monitor"
    network_mode: host
    pid: host
    volumes:
      - "/:/host:ro"
    environment:
      HOST_ROOT: "/host"
```

## Endpoints

| Ruta            | Descripción                                           |
| --------------- | ----------------------------------------------------- |
| `/`             | Panel web                                             |
| `/api/metricas` | CPU, memoria, discos, red y datos del sistema         |
| `/api/procesos` | 25 procesos con mayor uso de memoria                  |
| `/api/salud`    | Health check e indica el modo activo                  |

## Verificación

```bash
curl http://localhost:5000/api/salud
curl -s http://localhost:5000/api/metricas | python3 -m json.tool
```

En modo host, `sistema.modo` debe ser `"host"` y `sistema.distribucion` debe
mostrar la distro de WSL (p. ej. `Ubuntu 26.04.1 LTS`).
