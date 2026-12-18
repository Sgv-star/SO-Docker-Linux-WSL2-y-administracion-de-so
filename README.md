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
├── contenedor/       # Entorno Docker: compose, .env, scripts y código de los servicios
│   ├── docker-compose.yml
│   ├── .env.example
│   ├── iniciar.sh            # arranque guiado (up | down | logs)
│   ├── sincronizar-panel.sh  # copia panel/static → web
│   ├── jupyter.Dockerfile    # imagen Jupyter + PyTorch
│   ├── api/                  # servicio api (Node.js + Express)
│   ├── db/                   # servicio db (init.sql de PostgreSQL)
│   ├── monitor/              # servicio monitor (Flask + static/)
│   ├── web/                  # servicio web (Nginx + panel estático)
│   └── estres/               # servicio estres (Next.js 14, Actividad 2)
├── notebooks/        # Actividad 2: notebooks de entrenamiento IA
├── docs/
│   ├── guias/        # Guía técnica, configuración del entorno y enunciado (PDF)
│   ├── evidencias/   # Capturas E5, anexo de texto y PDF consolidado
│   └── informe-IEEE/ # Informe técnico IEEE (E4)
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
| `jupyter` | Jupyter Lab (Python + PyTorch) | 8888 | Notebooks y entrenamiento de IA  |
| `estres`  | Next.js 14 (TypeScript) | 3001 | App web de estrés (Actividad 2)            |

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
levanta los siete servicios. Al terminar imprime las URLs y el estado.

### Si aparece `Permission denied`

Algunos sistemas (o un clon hecho antes de marcar los permisos) no conservan el
bit de ejecución de los scripts. Se arregla con:

```bash
chmod +x contenedor/iniciar.sh contenedor/monitor/iniciar.sh contenedor/sincronizar-panel.sh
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
cd contenedor/monitor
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
- App web de estrés: <http://localhost:3001>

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
PUERTO_ESTRES=3001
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

El panel vive en `contenedor/monitor/static/`. Nginx sirve una copia en
`contenedor/web/` para no mezclar el panel con el código Python. Tras editar el
original, sincroniza:

```bash
./contenedor/sincronizar-panel.sh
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

## Miniproyecto (Actividad 2): Servidor de Aplicaciones Bajo Estrés

El entorno se amplía con una **segunda aplicación web** que genera carga
controlada sobre el servidor, y con un **notebook de entrenamiento de IA** que
consume CPU y memoria RAM. La ejecución simultánea de ambas cargas produce
condiciones de saturación observables para el análisis del sistema operativo.

### Qué se añadió

- **`contenedor/estres/`** — aplicación web en **Next.js 14 + App Router + TypeScript**,
  servicio nuevo en `docker-compose.yml`, sin modificar los servicios previos.
  Expuesta en el puerto **3001** (la API Node ya usa el 3000).
- **`notebooks/training_ai_model.ipynb`** — notebook de entrenamiento de una
  red neuronal convolucional, visible en Jupyter Lab en `/home/jovyan/actividad2`.
- **`contenedor/jupyter.Dockerfile`** — imagen de Jupyter con **PyTorch (CPU)**
  preinstalado, para que el notebook funcione sin ejecutar `!pip install`.
- `docker-compose.yml` — nuevo servicio `estres`, volumen del notebook y build
  de la imagen de Jupyter. Los servicios anteriores (`monitor`, `web`, `api`,
  `db`, `pgadmin`) no cambian.

### Aplicación web de estrés (`contenedor/estres/`)

Panel de control en <http://localhost:3001> para iniciar y detener
individualmente cuatro mecanismos, configurar sus parámetros y ver las métricas
en tiempo real (CPU%, RAM%, load average, conexiones y actividad de PostgreSQL).

| Mecanismo | Qué hace | Métrica observable |
| --- | --- | --- |
| **HTTP Flood** (`http`) | Lanza `N` peticiones HTTP concurrentes cada 50 ms contra Next.js y la API Node | CPU% del proceso `node` |
| **Query Flood** (`query`) | Ejecuta SELECTs con JOIN y agregaciones sobre una tabla auxiliar de 20 000 filas | CPU% de `postgres`, filas `active` en `pg_stat_activity` |
| **Insert Flood** (`insert`) | Inserta filas en lotes masivos (batch INSERT) | I/O de disco, WAL de PostgreSQL, `docker stats` |
| **Lock Contention** (`lock`) | Dos transacciones concurrentes bloquean la misma fila | `lock wait` en `pg_stat_activity`, `pg_locks` |

Parámetros configurables desde el panel: **conexiones**, **duración en
segundos** (0 = detener manualmente) y **tamaño del lote**.

La app se conecta a PostgreSQL con el driver nativo `pg` usando el nombre de
servicio `db` de la red `entorno_net`. Las tablas auxiliares que necesita
(`series`, `carga_insert`, `bloqueo`) se crean solas al iniciar cada mecanismo.

#### API de control

| Ruta | Método | Función |
| --- | --- | --- |
| `/api/salud` | GET | Estado de la app (objetivo del HTTP Flood) |
| `/api/metricas` | GET | Estado de los mecanismos + métricas del sistema y de PostgreSQL |
| `/api/estres/{http\|query\|insert\|lock}/iniciar` | POST | Inicia un mecanismo con sus parámetros |
| `/api/estres/{http\|query\|insert\|lock}/detener` | POST | Detiene un mecanismo |
| `/api/estres/detener-todos` | POST | Detiene los cuatro mecanismos |

Ejemplo de inicio por línea de comandos:

```bash
curl -X POST http://localhost:3001/api/estres/http/iniciar \
  -H "Content-Type: application/json" \
  -d '{"conexiones":8,"duracionSeg":30}'
```

### Notebook de entrenamiento IA (`notebooks/`)

El notebook `training_ai_model.ipynb` implementa una red neuronal convolucional
profunda que genera imágenes sintéticas de alta resolución y ejecuta el loop de
entrenamiento completo (forward + backward). Es el mecanismo que consume CPU y
RAM en la Actividad 2.

En Jupyter Lab (<http://localhost:8888>, token `entorno`) abre la carpeta
`actividad2` y el archivo `training_ai_model.ipynb`. La primera celda de código
instala PyTorch; las siguientes crean el dataset, el modelo y el entrenamiento.

> **Importante:** el notebook trae `IMG_SIZE = 5000`, que requiere más de 8 GB
> de RAM. Ajusta el parámetro según la memoria disponible antes de ejecutar:
> `1500` para 8 GB, `2000` para 12 GB, `2500` o más para 16 GB. Mantén
> `BATCH_SIZE = 1` si no hay GPU.

### Procedimiento de ejecución simultánea

1. Levantar el entorno (`./contenedor/iniciar.sh`) y comprobar `docker ps`.
2. Abrir `htop`, `watch -n1 'docker stats --no-stream'`, `vmstat 2 60 > vmstat_estres.txt`
   y `iostat -xz 2 10` en terminales independientes.
3. En <http://localhost:3001> activar **HTTP Flood** y **Query Flood**.
4. En Jupyter Lab ejecutar las celdas del notebook en orden, sin pausas.
5. Observar y capturar evidencias durante al menos 5 minutos.
6. Detener la app de estrés y luego interrumpir el kernel del notebook; esperar
   2 minutos y capturar la recuperación del sistema.

### Gestión y optimización

Medidas sugeridas por la guía para recuperar el sistema bajo saturación:

```bash
renice -n 10 -p <PID_de_python>                        # bajar prioridad del entrenamiento
docker update --cpus 1.0 jupyter                        # limitar CPUs del contenedor
docker update --memory 3g jupyter                        # limitar la RAM del contenedor
# y en el notebook: reducir IMG_SIZE; en el DataLoader: num_workers=0 o 1
```

### Evidencias (E5) — capturas y PDF

Las capturas etiquetadas de **htop, vmstat, iostat y docker stats** de cada escenario
(estado inicial, Actividad 1 por mecanismo, Actividad 2 sólo notebook, ejecución
simultánea ≥ 5 min, decisión de optimización y recuperación), junto con las de
`pg_stat_activity`, el panel de estrés y JupyterLab, están en
[`docs/evidencias/E5-actividad2/`](docs/evidencias/E5-actividad2/):

- [`Evidencias-E5-Actividad2.pdf`](docs/evidencias/E5-actividad2/Evidencias-E5-Actividad2.pdf) —
  PDF consolidado: portada, índice por escena, las 112 capturas etiquetadas y el anexo
  con los 88 archivos `.txt`/`.json`.
- `capturas/escena-*/` — las mismas capturas PNG agrupadas por escena.
- `txt/` — la salida de texto de cada captura (`htop`, `docker stats`, `vmstat`,
  `iostat`, `pg_stat_activity`, `vmstat_estres.txt`, métricas JSON).
- [`README.md`](docs/evidencias/E5-actividad2/README.md) — índice por escena y notas metodológicas.

Para las evidencias se ejecutó la copia de trabajo
`notebooks/training_ai_model_evidencia.ipynb` (modelo reducido: `IMG_SIZE = 128`,
capas densas 256, `num_workers = 0`; decisión de gestión §7.2 por la RAM disponible;
`epochs = 3` en la escena de sólo notebook y `epochs = 5` para cubrir los ≥ 5 min de la
ejecución simultánea, versión que queda ejecutada en el notebook entregado), sin
modificar el notebook original `notebooks/training_ai_model.ipynb`.
El límite de memoria de 3 GiB del contenedor `jupyter` se aplicó en caliente con
`docker update --memory 3g --memory-swap 3g jupyter`; `htop`, `iostat` (sysstat) y
`stress-ng` se instalaron sin sudo en `~/.local/opt` con wrappers en `~/.local/bin`.

### Informe técnico IEEE (E4)

Artículo en formato IEEE (dos columnas, abstract de 232 palabras, secciones I–VI,
apéndice y 10 referencias) de 8 páginas, con 11 figuras y 8 tablas, que resume metodología,
resultados cuantitativos, análisis y conclusiones de la Actividad 2, en
[`docs/informe-IEEE/`](docs/informe-IEEE/):
[`Informe-IEEE-Actividad2.pdf`](docs/informe-IEEE/Informe-IEEE-Actividad2.pdf), la fuente
`informe_ieee.html` y las figuras en `capturas/`. Todos los datos citados provienen de
las evidencias E5.

## Documentación

- `docs/guias/Configuracion entorno.pdf` — requisitos de la actividad.
- `docs/guias/Guía Técnica_ Entorno Multicontenedor con Docker y WSL2 (Ubuntu).pdf` — guía técnica.
- `docs/guias/Mini-proyecto SO (1).pdf` — enunciado del miniproyecto.
- `notebooks/training_ai_model.ipynb` — notebook original de entrenamiento de IA.
- `notebooks/training_ai_model_evidencia.ipynb` — copia de trabajo ejecutada (evidencias E5).
