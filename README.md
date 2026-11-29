# SO-Docker-Linux-WSL2-y-administración-de-sos

Proyecto del curso **Entorno de desarrollo - contenedores** (Ingeniería de Sistemas,
Universidad del Valle – Sede Tuluá).

Consiste en un **monitor de recursos del sistema operativo** (Linux / WSL2) desplegado
dentro de un entorno de contenedores Docker.

## Descripción

Aplicación web que muestra en tiempo real CPU, memoria, disco, red y procesos
principales del sistema operativo donde corre el contenedor.

- **Backend:** Python (Flask + psutil).
- **Frontend:** HTML, CSS y JavaScript (sin dependencias externas).

## Estructura del repositorio

```
.
├── monitor/   # Monitor: app.py, static/ (panel), Dockerfile
├── web/              # Panel estático + nginx.conf que sirve el panel (Nginx)
├── contenedor/       # docker-compose.yml, .env.example, api/ (Node.js), db/
├── docs/             # Guía técnica y de configuración del entorno (PDF)
└── README.md
```

## Arquitectura

| Servicio  | Tecnología            | Puerto | Función                                    |
| --------- | --------------------- | ------ | ------------------------------------------ |
| `monitor` | Python + Flask        | 5000   | Monitorea los recursos del WSL (modo host) |
| `web`     | Nginx (Alpine)        | 8080   | Sirve el panel y hace proxy a `/api/*`     |
| `api`     | Node.js 20 + Express  | 3000   | API REST conectada a PostgreSQL            |
| `db`      | PostgreSQL 16         | 5432   | Base de datos con persistencia             |
| `pgadmin` | pgAdmin 4             | 5050   | Administración gráfica de PostgreSQL       |
| `jupyter` | Jupyter Lab (Python)  | 8888   | Notebooks para analizar métricas           |

El monitor corre con `pid: host` y monta `/` en `/host` (solo lectura) para medir
la **distro Ubuntu de WSL**, no el contenedor aislado.

## Requisitos previos

- Windows 10/11 con **WSL2** y una distribución **Ubuntu**
- **Docker Engine** y **Docker Compose** (v2)
- **Git**

## Instalación

```bash
git clone git@github.com:Sgv-star/SO-Docker-Linux-WSL2-y-administraci-n-de-so-s.git
cd SO-Docker-Linux-WSL2-y-administraci-n-de-so-s
./contenedor/iniciar.sh
```

Ese único comando crea `contenedor/.env`, construye la imagen del monitor y
levanta los seis servicios. Al terminar imprime las URLs y el estado.

Si Docker no responde, arranca el demonio primero:

```bash
sudo service docker start
```

### Comandos del entorno

```bash
./contenedor/iniciar.sh        # levantar todo
./contenedor/iniciar.sh down   # detener y eliminar contenedores
./contenedor/iniciar.sh logs   # seguir los logs
```

### Ejecución local sin contenedores

Requiere Python 3. La forma recomendada (crea un entorno aislado):

```bash
cd monitor
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Flask imprime la dirección en la terminal:

```
 * Running on http://127.0.0.1:5000
```

Copia esa dirección en el navegador. Para usar otro puerto: `PORT=8000 python app.py`.

> Si `python3 -m venv` falla con *"ensurepip is not available"*, instala el
> paquete del sistema y repite:
> `sudo apt install python3-venv python3-pip`
> Alternativa sin sudo: `python3 -m pip install --user virtualenv` y luego
> `python3 -m virtualenv .venv`.

En este modo el monitor se ejecuta sobre el propio Linux, así que
`/api/metricas` reporta `"modo": "local"` con los datos reales del sistema.

### Servicios disponibles

- Panel del monitor: <http://localhost:8080>
- API Node: <http://localhost:3000/api>
- pgAdmin: <http://localhost:5050> (usuario `admin@entorno.com` / `admin123`)
- Jupyter Lab: <http://localhost:8888> (token `entorno`)

> Las credenciales por defecto están en `contenedor/.env.example`. Cámbialas en
> `contenedor/.env` si vas a exponer el entorno fuera de tu máquina.

### Editar el panel

El panel vive en `monitor/static/`. Nginx sirve una copia en `web/` para no
mezclar el panel con el código Python. Tras editar el original, sincroniza:

```bash
./sincronizar-panel.sh
```

### Permisos necesarios

El monitor usa `pid: host` y monta `/` en modo lectura para ver los recursos de
la distro Linux. Requiere que tu usuario pueda ejecutar Docker (grupo `docker`)
y que el entorno no aplique restricciones de seguridad adicionales.

## Endpoints de la aplicación

| Ruta            | Descripción                                    |
| --------------- | ---------------------------------------------- |
| `/`             | Panel web de monitoreo                         |
| `/api/metricas` | CPU, memoria, discos, red y datos del sistema  |
| `/api/procesos` | Procesos con mayor consumo de memoria          |
| `/api/salud`    | Estado del servicio (health check)             |

## Capturas de pantalla

> Pendiente: agregar imágenes del panel en `docs/evidencias/`.

## Documentación

- `docs/Configuracion entorno.pdf` — requisitos de la actividad.
- `docs/Guía Técnica_ Entorno Multicontenedor con Docker y WSL2 (Ubuntu).pdf` — guía técnica.
