import { Pool } from 'pg';

const globalForPg = global as unknown as { pgPool?: Pool; dbInitialized?: boolean };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL || 'postgresql://postgres:postgres@postgres:5432/postgres',
    max: 60, // Permite alta concurrencia sin agotar el driver
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== 'production') globalForPg.pgPool = pool;

export async function ensureSchema() {
  if (globalForPg.dbInitialized) return;
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        city TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        sku TEXT NOT NULL,
        category TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL
      );
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        customer_id INT REFERENCES customers(id),
        product_id INT REFERENCES products(id),
        quantity INT NOT NULL,
        total NUMERIC(12,2) NOT NULL,
        payload TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS lock_target (
        id INT PRIMARY KEY,
        counter INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT NOW()
      );
      INSERT INTO lock_target (id, counter) VALUES (1, 0) ON CONFLICT (id) DO NOTHING;
    `);

    const { rows } = await client.query('SELECT COUNT(*)::int AS c FROM customers');
    if (rows[0].c < 100) {
      await client.query(`
        INSERT INTO customers (name, city)
        SELECT 'Cliente ' || g, (ARRAY['Tuluá','Cali','Bogotá','Medellín'])[1 + (g % 4)]
        FROM generate_series(1, 500) g;

        INSERT INTO products (sku, category, price)
        SELECT 'SKU-' || g, (ARRAY['Tech','Hogar','Ropa','Audio'])[1 + (g % 4)], (random()*500 + 10)::numeric(10,2)
        FROM generate_series(1, 200) g;

        INSERT INTO orders (customer_id, product_id, quantity, total, payload)
        SELECT 1 + (random()*499)::int, 1 + (random()*199)::int, 1 + (random()*5)::int,
               (random()*1000 + 20)::numeric(12,2), repeat('X', 200)
        FROM generate_series(1, 5000) g;
      `);
    }
    globalForPg.dbInitialized = true;
  } finally {
    client.release();
  }
}
