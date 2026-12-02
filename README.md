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

> El monitor necesita `pid: host` y acceso de solo lectura a `/`, características
> propias de Linux. Por eso el proyecto debe ejecutarse **dentro de Ubuntu WSL2**
> (o en cualquier Linux), no en Windows nativo ni en macOS.

## Instalación

```bash
git clone https://github.com/Sgv-star/SO-Docker-Linux-WSL2-y-administracion-de-so.git
cd SO-Docker-Linux-WSL2-y-administracion-de-so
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

### Administración del entorno

Comandos de Docker pedidos en la guía, ejecutados desde Ubuntu WSL2.

**Listar contenedores y su estado**

```bash
docker ps                                              # solo los activos
docker ps -a                                           # incluye los detenidos
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

**Ver los logs de un servicio**

```bash
docker logs db --tail 50        # últimas 50 líneas de PostgreSQL
docker logs -f monitor          # seguir en vivo (Ctrl + C para salir)
```

**Entrar a un contenedor**

```bash
docker exec -it db psql -U admin -d entorno    # consola SQL
docker exec -it web sh                         # shell dentro de Nginx
```

**Redes y volúmenes**

```bash
docker network ls      # debe aparecer entorno_net
docker volume ls       # incluye entorno-lab_pgdata y *_pgadmin
```

**Ciclo de vida del entorno**

```bash
docker compose -f contenedor/docker-compose.yml up -d --build   # construye y levanta (o ./contenedor/iniciar.sh)
docker compose -f contenedor/docker-compose.yml up -d           # levanta sin reconstruir imagenes
docker compose -f contenedor/docker-compose.yml down            # detiene y elimina contenedores y red
```

> `down -v` **borra los volúmenes** y con ellos la base de datos. Úsalo solo si
> quieres recrear `init.sql` desde cero.

**Reiniciar un solo servicio sin tocar los demás**

```bash
docker compose -f contenedor/docker-compose.yml restart web
```

**Inspeccionar un contenedor (IP interna en `entorno_net`)**

```bash
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' db
```

**Consumo de recursos de cada contenedor**

```bash
docker stats --no-stream
```

**Validar conectividad entre servicios**

```bash
curl -s http://localhost:3000/api/salud        # API Node -> PostgreSQL
curl -s http://localhost:8080/api/salud        # panel -> monitor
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

### Cambiar los puertos

Si algún puerto ya está ocupado en tu máquina (lo más habitual es el **5432** por
otro PostgreSQL o el **8080** por otro servidor web), edita `contenedor/.env` y
cambia solo el puerto del host:

```bash
PUERTO_PANEL=8080
PUERTO_API=3000
PUERTO_DB=5433      # <- cambiado porque 5432 estaba ocupado
PUERTO_PGADMIN=5050
PUERTO_JUPYTER=8888
```

Después vuelve a levantar el entorno:

```bash
./contenedor/iniciar.sh down
./contenedor/iniciar.sh
```

El script imprime las URLs con los puertos que hayas configurado. El puerto
**interno** de cada contenedor no cambia, así que la comunicación entre
servicios (`api` → `db:5432`, `web` → `monitor:5000`) sigue funcionando igual.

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

### Errores comunes y cómo resolverlos

| Error observado | Causa | Solución |
| --- | --- | --- |
| `Permission denied` al ejecutar `iniciar.sh` | El clon no conservó el bit de ejecución | `chmod +x contenedor/iniciar.sh` o `bash contenedor/iniciar.sh` |
| `bad interpreter: /usr/bin/env^M` | El archivo se guardó con saltos CRLF | `sed -i 's/\r$//' contenedor/iniciar.sh` |
| `Cannot connect to the Docker daemon` | El demonio de Docker está apagado | `sudo systemctl start docker` o `sudo service docker start` |
| `permission denied ... docker.sock` | El usuario no está en el grupo `docker` | `sudo usermod -aG docker $USER && newgrp docker` |
| `port is already allocated` (5432, 8080…) | Otro servicio ocupa ese puerto | Cambia ese puerto en `contenedor/.env` (p. ej. `PUERTO_DB=5433`) y vuelve a levantar |
| `ECONNREFUSED 127.0.0.1:5432` desde la API | Se usó `localhost` como host de la base | Dentro de Docker el host se llama **`db`**, no `localhost` |
| La tabla `visitas` no aparece | El volumen ya existía de una ejecución previa | `docker compose down -v` y volver a levantar (borra los datos) |
| La API responde al poco de arrancar, no al instante | `iniciar.sh` no espera a `api` ni `pgadmin` | Espera unos segundos o consulta `docker compose ps` |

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
