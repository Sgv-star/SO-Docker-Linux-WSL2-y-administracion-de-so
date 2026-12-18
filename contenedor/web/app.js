// Frontend del monitor: consulta /api/metricas y /api/procesos y pinta el panel.

const INTERVALO_MS = 2000;
const MAX_MUESTRAS = 40;

const historialCpu = [];
const historialRam = [];
let pausado = false;
let temporizador = null;

const $ = (id) => document.getElementById(id);

/** Devuelve la clase de color segun el porcentaje de uso. */
function nivel(porcentaje) {
  if (porcentaje >= 85) return "alto";
  if (porcentaje >= 60) return "medio";
  return "bajo";
}

function pintarBarra(elemento, porcentaje) {
  elemento.style.width = `${Math.min(porcentaje, 100)}%`;
  elemento.className = `relleno ${nivel(porcentaje)}`;
}

/** Dibuja un grafico de linea simple en un canvas 2D. */
function dibujarGrafico(canvas, datos, color) {
  const ctx = canvas.getContext("2d");
  const ancho = canvas.clientWidth;
  const alto = canvas.height;
  canvas.width = ancho;
  ctx.clearRect(0, 0, ancho, alto);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const y = (alto / 4) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ancho, y);
    ctx.stroke();
  }

  if (datos.length < 2) return;

  const paso = ancho / (MAX_MUESTRAS - 1);
  ctx.beginPath();
  datos.forEach((valor, indice) => {
    const x = indice * paso;
    const y = alto - (valor / 100) * alto;
    if (indice === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.lineTo((datos.length - 1) * paso, alto);
  ctx.lineTo(0, alto);
  ctx.closePath();
  ctx.fillStyle = `${color}22`;
  ctx.fill();
}

function agregarMuestra(historial, valor) {
  historial.push(valor);
  if (historial.length > MAX_MUESTRAS) historial.shift();
}

function distribucionLegible(texto) {
  if (!texto) return "N/D";
  // El backend ya envia el nombre limpio (PRETTY_NAME). Se mantiene el
  // analisis del formato antiguo por compatibilidad con versiones previas.
  const nombre = texto.match(/PRETTY_NAME="?([^"\n]+)"?/);
  if (nombre) return nombre[1];
  const primera = texto.split("\n")[0].trim();
  return primera || "Linux";
}

function formatearDuracion(segundos) {
  const dias = Math.floor(segundos / 86400);
  const horas = Math.floor((segundos % 86400) / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  if (dias > 0) return `${dias}d ${horas}h`;
  if (horas > 0) return `${horas}h ${minutos}m`;
  return `${minutos}m`;
}

function pintarSistema(sistema) {
  const moderos = {
    host: "Monitoreando: Linux / WSL2",
    contenedor: "Monitoreando: contenedor aislado",
    local: "Monitoreando: sistema local",
  };
  $("hostInfo").textContent =
    `${sistema.hostname} · ${distribucionLegible(sistema.distribucion)} · kernel ${sistema.version_kernel}` +
    (sistema.es_wsl ? " · WSL2" : "");
  $("infoSistema").innerHTML = [
    ["Hostname", sistema.hostname],
    ["Distribución", distribucionLegible(sistema.distribucion)],
    ["Modo", moderos[sistema.modo] || sistema.modo],
    ["Kernel", sistema.version_kernel],
    ["Arquitectura", sistema.arquitectura],
    ["WSL", sistema.es_wsl ? "Sí" : "No"],
    ["Python", sistema.python],
    ["Uptime del SO", formatearDuracion(sistema.uptime_so || 0)],
  ]
    .map(([clave, valor]) => `<dt>${clave}</dt><dd>${valor}</dd>`)
    .join("");
}

function pintarCpu(cpu) {
  pintarBarra($("barraCpu"), cpu.uso_porcentaje);
  $("valorCpu").textContent = cpu.uso_porcentaje.toFixed(1);
  $("detalleCpu").textContent =
    `${cpu.nucleos_logicos} hilos · ${cpu.nucleos_fisicos || "?"} núcleos · ` +
    `${cpu.frecuencia_mhz || "?"} MHz · carga ${cpu.carga_promedio.join(" / ")}`;

  agregarMuestra(historialCpu, cpu.uso_porcentaje);
  dibujarGrafico($("graficoCpu"), historialCpu, "#38bdf8");

  $("nucleos").innerHTML = cpu.uso_por_nucleo
    .map((uso, indice) => `
      <div class="nucleo">
        <span>Núcleo ${indice} · ${uso.toFixed(0)}%</span>
        <div class="medidor"><div class="relleno ${nivel(uso)}" style="width:${uso}%"></div></div>
      </div>`)
    .join("");
}

function pintarMemoria(memoria) {
  pintarBarra($("barraRam"), memoria.porcentaje);
  $("valorRam").textContent = memoria.porcentaje.toFixed(1);
  $("detalleRam").textContent =
    `${memoria.usada_gb} GB de ${memoria.total_gb} GB · swap ${memoria.swap.usada_gb}/${memoria.swap.total_gb} GB`;

  agregarMuestra(historialRam, memoria.porcentaje);
  dibujarGrafico($("graficoRam"), historialRam, "#34d399");
}

function pintarDiscos(discos) {
  const principal = discos[0];
  if (!principal) {
    $("detalleDisco").textContent = "Sin discos detectados";
    return;
  }
  pintarBarra($("barraDisco"), principal.porcentaje);
  $("valorDisco").textContent = principal.porcentaje.toFixed(1);
  $("detalleDisco").textContent =
    `${principal.punto_montaje} · ${principal.usado_gb} GB de ${principal.total_gb} GB (${principal.sistema_archivos})`;
}

function pintarRed(red) {
  const filas = [
    ["Descargado", `${red.bytes_recibidos_mb} MB`],
    ["Enviado", `${red.bytes_enviados_mb} MB`],
    ["Paquetes recibidos", red.paquetes_recibidos.toLocaleString("es")],
    ["Paquetes enviados", red.paquetes_enviados.toLocaleString("es")],
  ];
  red.interfaces
    .filter((interfaz) => interfaz.ipv4)
    .forEach((interfaz) => filas.push([interfaz.nombre, interfaz.ipv4]));
  $("listaRed").innerHTML = filas
    .map(([clave, valor]) => `<li><span>${clave}</span><strong>${valor}</strong></li>`)
    .join("");
}

function pintarProcesos(procesos) {
  const cuerpo = $("tablaProcesos");
  if (!procesos.length) {
    cuerpo.innerHTML = '<tr><td colspan="5" class="vacio">Sin datos</td></tr>';
    return;
  }
  cuerpo.innerHTML = procesos
    .map((proceso) => `
      <tr>
        <td>${proceso.pid}</td>
        <td>${proceso.nombre}</td>
        <td>${proceso.usuario || "-"}</td>
        <td>${(proceso.cpu_porcentaje || 0).toFixed(1)}</td>
        <td>${proceso.memoria_porcentaje.toFixed(1)}</td>
      </tr>`)
    .join("");
}

function marcarEstado(conectado) {
  $("puntoEstado").className = `punto ${conectado ? "estado-ok" : "estado-error"}`;
  $("textoEstado").textContent = conectado ? "En vivo" : "Sin conexión";
}

async function consultarJson(ruta) {
  const respuesta = await fetch(ruta, { cache: "no-store" });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return respuesta.json();
}

async function actualizar() {
  try {
    const metricas = await consultarJson("/api/metricas");
    pintarSistema({ ...metricas.sistema, uptime_so: metricas.cpu.tiempo_activo });
    pintarCpu(metricas.cpu);
    pintarMemoria(metricas.memoria);
    pintarDiscos(metricas.discos);
    pintarRed(metricas.red);
    marcarEstado(true);
    $("ultimaActualizacion").textContent =
      `Actualizado: ${new Date().toLocaleTimeString("es")}`;
  } catch (error) {
    marcarEstado(false);
  }

  try {
    pintarProcesos(await consultarJson("/api/procesos"));
  } catch (error) {
    /* el estado ya se refleja en el indicador de conexion */
  }
}

function planificar() {
  if (!pausado) actualizar();
  temporizador = setTimeout(planificar, INTERVALO_MS);
}

$("btnPausa").addEventListener("click", () => {
  pausado = !pausado;
  $("btnPausa").textContent = pausado ? "Reanudar" : "Pausar";
});

window.addEventListener("resize", () => {
  dibujarGrafico($("graficoCpu"), historialCpu, "#38bdf8");
  dibujarGrafico($("graficoRam"), historialRam, "#34d399");
});

planificar();
