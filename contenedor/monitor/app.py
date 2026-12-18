"""Monitor de recursos del sistema operativo (Linux / WSL2).

Backend Flask que expone metricas de CPU, memoria, disco, red, procesos y
contenedores. Las rutas /api/* son consumidas por el frontend en static/.

Modos de ejecucion
------------------
- ``host``: el contenedor corre con ``--pid=host`` y ``/`` montado de solo
  lectura en ``/host`` (ver docker-compose.yml). Se monitorea la distro
  Ubuntu de WSL: particiones, procesos, uptime y version reales.
- ``contenedor``: ``python app.py`` directo o contenedor sin esos permisos.
  Se reportan las metricas del espacio de nombres propio.
- ``local``: ejecucion fuera de Docker en el propio Linux/WSL.
"""

import os
import platform
import shutil
import socket
import time
from datetime import datetime, timezone

import psutil
from flask import Flask, jsonify, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

# Punto de montaje de solo lectura del sistema de archivos del host.
HOST_ROOT = os.environ.get("HOST_ROOT", "/host")
HOST_ROOT_ACTIVO = os.path.isdir(os.path.join(HOST_ROOT, "etc"))

app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="/static")

# Marca de tiempo del arranque para calcular el uptime del proceso.
START_TIME = time.time()


def modo_monitoreo():
    """host = monitoreando la distro WSL; contenedor = namespace aislado."""
    if HOST_ROOT_ACTIVO:
        return "host"
    if os.path.exists("/.dockerenv") or "docker" in (_leer_texto("/proc/1/cgroup") or ""):
        return "contenedor"
    return "local"


def _ruta_host(*partes):
    """Ruta dentro del host si esta montado; si no, la ruta normal."""
    if HOST_ROOT_ACTIVO:
        return os.path.join(HOST_ROOT, *partes)
    return os.path.join(os.sep, *partes)


def _bytes_a_gb(valor):
    return round(valor / (1024 ** 3), 2)


def _leer_texto(ruta):
    """Lee un archivo pequeno de /proc o /sys y devuelve None si no existe."""
    try:
        with open(ruta, "r", encoding="utf-8") as archivo:
            return archivo.read().strip()
    except OSError:
        return None


def _uptime_host():
    """Uptime real del kernel. psutil.boot_time() puede devolver 0 si
    /proc/stat no es accesible; se usa /host/proc/uptime como respaldo."""
    segundos = _leer_texto(_ruta_host("proc", "uptime"))
    if segundos:
        try:
            return int(float(segundos.split()[0]))
        except (ValueError, IndexError):
            pass
    return int(time.time() - psutil.boot_time())


def _hostname_host():
    """Nombre real de la maquina. Dentro de un contenedor socket.gethostname()
    devuelve el ID del contenedor, asi que en modo host se lee /host/etc/hostname."""
    nombre = _leer_texto(_ruta_host("etc", "hostname"))
    if nombre:
        return nombre.split()[0]
    return socket.gethostname()


def _distribucion_host():
    """Nombre legible de la distro (PRETTY_NAME de os-release)."""
    contenido = _leer_texto(_ruta_host("etc", "os-release"))
    if not contenido:
        return f"{platform.system()} {platform.release()}"
    for linea in contenido.splitlines():
        if linea.startswith("PRETTY_NAME="):
            return linea.split("=", 1)[1].strip().strip('"')
    return contenido.splitlines()[0]


def info_sistema():
    kernel = platform.release()
    return {
        "hostname": _hostname_host(),
        "sistema": platform.system(),
        "version_kernel": kernel,
        "distribucion": _distribucion_host(),
        "arquitectura": platform.machine(),
        "python": platform.python_version(),
        "es_wsl": "microsoft" in kernel.lower() or "-wsl" in kernel.lower(),
        "modo": modo_monitoreo(),
        "hora_servidor": datetime.now(timezone.utc).isoformat(),
        "uptime_segundos": round(time.time() - START_TIME),
    }


def info_cpu():
    frecuencia = psutil.cpu_freq()
    return {
        "uso_porcentaje": psutil.cpu_percent(interval=0.5),
        "uso_por_nucleo": psutil.cpu_percent(interval=None, percpu=True),
        "nucleos_fisicos": psutil.cpu_count(logical=False),
        "nucleos_logicos": psutil.cpu_count(logical=True),
        "frecuencia_mhz": round(frecuencia.current, 0) if frecuencia else None,
        "carga_promedio": [round(v, 2) for v in psutil.getloadavg()],
        "tiempo_activo": _uptime_host(),
    }


def info_memoria():
    memoria = psutil.virtual_memory()
    swap = psutil.swap_memory()
    return {
        "total_gb": _bytes_a_gb(memoria.total),
        "usada_gb": _bytes_a_gb(memoria.used),
        "libre_gb": _bytes_a_gb(memoria.available),
        "porcentaje": memoria.percent,
        "swap": {
            "total_gb": _bytes_a_gb(swap.total),
            "usada_gb": _bytes_a_gb(swap.used),
            "porcentaje": swap.percent,
        },
    }


def _formatear_disco(montaje, dispositivo, sistema_archivos, uso):
    return {
        "punto_montaje": montaje,
        "dispositivo": dispositivo,
        "sistema_archivos": sistema_archivos,
        "total_gb": _bytes_a_gb(uso.total),
        "usado_gb": _bytes_a_gb(uso.used),
        "libre_gb": _bytes_a_gb(uso.free),
        "porcentaje": uso.percent,
    }


def info_discos():
    discos = []
    dispositivos_vistos = set()

    def agregar(montaje, dispositivo, sistema_archivos):
        if dispositivo in dispositivos_vistos:
            return
        try:
            uso = psutil.disk_usage(montaje)
        except (PermissionError, OSError):
            return
        dispositivos_vistos.add(dispositivo)
        discos.append(_formatear_disco(montaje, dispositivo, sistema_archivos, uso))

    for particion in psutil.disk_partitions(all=False):
        montaje = particion.mountpoint
        # En contenedores, psutil puede listar los bind-mounts de archivos
        # (/etc/hosts, /etc/resolv.conf...) como particiones: no son discos.
        if not os.path.isdir(montaje):
            continue
        # En modo host el punto real es /host (montaje de solo lectura).
        if HOST_ROOT_ACTIVO and (montaje == "/" or montaje.startswith(HOST_ROOT + "/")):
            montaje = HOST_ROOT + montaje
        agregar(montaje, particion.device, particion.fstype)

    # psutil a veces no reporta el arbol raiz, pero su uso si es consultable:
    # se usa como respaldo para no dejar el panel vacio.
    if not discos:
        agregar(HOST_ROOT if HOST_ROOT_ACTIVO else "/", "overlay", "overlay")
    return discos


def info_red():
    contadores = psutil.net_io_counters()
    interfaces = []
    for nombre, direcciones in psutil.net_if_addrs().items():
        ipv4 = next((a.address for a in direcciones if a.family == socket.AF_INET), None)
        interfaces.append({"nombre": nombre, "ipv4": ipv4})
    return {
        "bytes_enviados_mb": round(contadores.bytes_sent / (1024 ** 2), 2),
        "bytes_recibidos_mb": round(contadores.bytes_recv / (1024 ** 2), 2),
        "paquetes_enviados": contadores.packets_sent,
        "paquetes_recibidos": contadores.packets_recv,
        "interfaces": interfaces,
    }


def listar_procesos(limite=25):
    """Procesos con mayor consumo de memoria. En modo host ve los del WSL."""
def _nombre_completo(proceso, info):
    """El campo Name de /proc se trunca a 15 caracteres. Se intenta cmdline
    (nombre del ejecutable, ya que el contenedor no puede leer el binario del
    host para obtener el nombre del proceso)."""
    try:
        partes = proceso.cmdline()
        if partes:
            return os.path.basename(partes[0])
    except (psutil.Error, OSError):
        pass
    return info["name"] or "-"


def listar_procesos(limite=25):
    """Procesos con mayor consumo de memoria. En modo host ve los del WSL."""
    procesos = psutil.process_iter(
        ["pid", "name", "username", "memory_percent", "cpu_percent"],
        ad_value=None,
    )
    candidatos = []
    for proceso in procesos:
        info = proceso.info
        # En modo host, /proc/<pid> puede ser inaccesible (procesos de otros
        # usuarios): falta memory_percent y el proceso se descarta.
        if info.get("memory_percent") is None:
            continue
        info["nombre_completo"] = _nombre_completo(proceso, info)
        candidatos.append(info)

    candidatos.sort(key=lambda info: info.get("memory_percent") or 0, reverse=True)
    return [
        {
            "pid": info["pid"],
            "nombre": info["nombre_completo"],
            "usuario": info["username"],
            "cpu_porcentaje": info["cpu_percent"],
            "memoria_porcentaje": round(info["memory_percent"] or 0, 2),
        }
        for info in candidatos[:limite]
    ]


def info_contenedores():
    """Detecta si corremos dentro de un contenedor (cgroup v2 o v1)."""
    cgroup = _leer_texto("/proc/1/cgroup") or ""
    en_contenedor = os.path.exists("/.dockerenv") or "docker" in cgroup or "containerd" in cgroup
    return {
        "en_contenedor": en_contenedor,
        "id_contenedor": socket.gethostname(),
        "cgroup": cgroup.splitlines()[-1] if cgroup else None,
    }


@app.get("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")


@app.get("/api/metricas")
def metricas():
    """Resumen completo en una sola peticion para el panel principal."""
    return jsonify({
        "sistema": info_sistema(),
        "cpu": info_cpu(),
        "memoria": info_memoria(),
        "discos": info_discos(),
        "red": info_red(),
        "contenedor": info_contenedores(),
    })


@app.get("/api/procesos")
def procesos():
    return jsonify(listar_procesos())


@app.get("/api/salud")
def salud():
    """Endpoint usado por Nginx y por Docker HEALTHCHECK."""
    return jsonify({
        "estado": "ok",
        "modo": modo_monitoreo(),
        "marca_tiempo": datetime.now(timezone.utc).isoformat(),
    })


if __name__ == "__main__":
    puerto = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=puerto)
