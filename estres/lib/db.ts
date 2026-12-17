import { Pool } from "pg";

// Pool unico de conexiones compartido por todos los mecanismos de estres.
// Conecta con el contenedor `db` por el nombre de servicio en la red Docker.
export const pool = new Pool({
  host: process.env.DB_HOST || "db",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || "entorno",
  user: process.env.DB_USER || "admin",
  password: process.env.DB_PASSWORD || "admin123",
  max: 20,
});
