"use client";

import { useState } from "react";

type Parametro = {
  clave: string;
  etiqueta: string;
  defecto: number;
  max: number;
};

type EstadoMecanismo = {
  activo: boolean;
  inicio: number | null;
  fin: number | null;
  peticiones: number;
  errores: number;
  duracionMs: number;
  parametros: Record<string, unknown>;
};

type Props = {
  id: string;
  titulo: string;
  descripcion: string;
  parametros: Parametro[];
  estado?: EstadoMecanismo;
  alCambiar: () => void;
};

export default function Mecanismo({
  id,
  titulo,
  descripcion,
  parametros,
  estado,
  alCambiar,
}: Props) {
  const [valores, setValores] = useState<Record<string, number>>(() =>
    Object.fromEntries(parametros.map((p) => [p.clave, p.defecto]))
  );
  const [ocupado, setOcupado] = useState(false);

  const activo = estado?.activo ?? false;

  const ejecutar = async (accion: "iniciar" | "detener") => {
    setOcupado(true);
    try {
      await fetch(`/api/estres/${id}/${accion}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(valores),
      });
      alCambiar();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <article className="tarjeta">
      <h2>
        {titulo}
        <span className={`estado ${activo ? "encendido" : "apagado"}`}>
          {activo ? "Activo" : "Inactivo"}
        </span>
      </h2>
      <p className="descripcion">{descripcion}</p>

      {parametros.map((p) => (
        <label className="parametro" key={p.clave}>
          <span>{p.etiqueta}</span>
          <input
            type="number"
            min={0}
            max={p.max}
            value={valores[p.clave]}
            disabled={activo}
            onChange={(e) =>
              setValores((v) => ({ ...v, [p.clave]: Number(e.target.value) }))
            }
          />
        </label>
      ))}

      <div className="contadores">
        <span>
          <strong>{estado?.peticiones ?? 0}</strong>
          peticiones
        </span>
        <span>
          <strong>{estado?.errores ?? 0}</strong>
          errores
        </span>
      </div>

      <div className="botones">
        <button
          className="iniciar"
          disabled={activo || ocupado}
          onClick={() => ejecutar("iniciar")}
        >
          Iniciar
        </button>
        <button
          className="detener"
          disabled={!activo || ocupado}
          onClick={() => ejecutar("detener")}
        >
          Detener
        </button>
      </div>
    </article>
  );
}
