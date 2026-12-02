// API REST minima con Express y PostgreSQL.
// Endpoints: /api (prueba JSON), /api/salud y /api/visitas (consulta a la BD).

const express = require("express");
const { Pool } = require("pg");

const puerto = Number(process.env.PORT || 3000);

const pool = new Pool({
  host: process.env.DB_HOST || "db",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || "entorno",
  user: process.env.DB_USER || "admin",
  password: process.env.DB_PASSWORD || "admin123",
});

const app = express();
app.use(express.json());

app.get("/api", (req, res) => {
  res.json({ mensaje: "API del entorno multicontenedor", servicio: "api", hora: new Date().toISOString() });
});

app.get("/api/salud", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ estado: "ok", base_de_datos: "conectada" });
  } catch (error) {
    res.status(503).json({ estado: "error", base_de_datos: "sin conexion", detalle: error.message });
  }
});

app.get("/api/visitas", async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT COUNT(*)::int AS total FROM visitas");
    res.json({ visitas: rows[0].total });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`));
