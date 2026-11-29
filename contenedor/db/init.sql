-- Script de inicializacion de PostgreSQL (se ejecuta en el primer arranque).
CREATE TABLE IF NOT EXISTS visitas (
    id         SERIAL PRIMARY KEY,
    registrada TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO visitas (registrada) VALUES (now()), (now()), (now());
