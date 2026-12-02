# SO-Docker-Linux-WSL2-y-administración-de-sos

Proyecto del curso **Entorno de desarrollo - contenedores** (Ingeniería de Sistemas,
Universidad del Valle – Sede Tuluá).

Consiste en un **monitor de recursos del sistema operativo** (Linux / WSL2) desplegado
dentro de un entorno de contenedores Docker.

## Autores

| Nombre | Código |
| --- | --- |
| Santiago Gonzalez Villada | 2559994 |
| Juan Manuel Vasquez Segura | 2559961 |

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

### Si aparece `Permission denied`

Algunos sistemas (o un clon hecho antes de marcar los permisos) no conservan el
bit de ejecución de los scripts. Se arregla con:

```bash
chmod +x contenedor/iniciar.sh monitor/iniciar.sh sincronizar-panel.sh
```

O bien se ejecuta con `bash` sin tocar permisos:

```bash
bash contenedor/iniciar.sh
```

> Si el clon se hizo en Windows y se copió a WSL, los archivos pueden tener
> finales de línea `CRLF`, lo que produce errores como
> `bad interpreter: /usr/bin/env^M`. En ese caso:
> `sed -i 's/\r$//' contenedor/iniciar.sh`.

Si Docker no responde, arranca el demonio primero:

```bash
sudo systemctl start docker    # systemd (Ubuntu 24.04 y posteriores)
sudo service docker start      # equivalente en distros sin systemd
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

Todas las imágenes están en [`docs/evidencias/`](docs/evidencias/) y se
obtuvieron ejecutando el entorno completo con `./contenedor/iniciar.sh`.

### Panel de monitoreo

Vista en vivo de los recursos de la distro Linux/WSL2: CPU, memoria, disco, red,
núcleos y los 25 procesos con mayor consumo de memoria.

![Panel del monitor](docs/evidencias/01-panel-monitor.png)

### Estado de los contenedores

```
$ cd contenedor && docker compose ps
NAME      SERVICE   STATUS
api       api       Up 5 minutes
db        db        Up 5 minutes (healthy)
jupyter   jupyter   Up 5 minutes (healthy)
monitor   monitor   Up 5 minutes (healthy)
pgadmin   pgadmin   Up 5 minutes
web       web       Up 5 minutes

$ curl -s http://localhost:8080/api/salud
{"estado":"ok","marca_tiempo":"2026-12-01T23:55:48.182920+00:00","modo":"host"}
```

El campo `"modo": "host"` confirma que el monitor está leyendo el sistema Linux
real y no únicamente su propio contenedor. La salida completa está en
[`docs/evidencias/terminal-estado.txt`](docs/evidencias/terminal-estado.txt).

### API Node.js conectada a PostgreSQL

`/api/visitas` devuelve `{"visitas": 3}`, leídos de la tabla creada por
`contenedor/db/init.sql`.

![API Node](docs/evidencias/04-api-node.png)

### Métricas en formato JSON

Respuesta cruda de `/api/metricas`, la fuente de datos del panel.

![Métricas JSON](docs/evidencias/05-api-metricas.png)

### pgAdmin y Jupyter Lab

| pgAdmin (puerto 5050) | Jupyter Lab (puerto 8888) |
| --- | --- |
| ![pgAdmin](docs/evidencias/02-pgadmin-login.png) | ![Jupyter](docs/evidencias/03-jupyter-login.png) |

## Documentación

- `docs/Configuracion entorno.pdf` — requisitos de la actividad.
- `docs/Guía Técnica_ Entorno Multicontenedor con Docker y WSL2 (Ubuntu).pdf` — guía técnica.
