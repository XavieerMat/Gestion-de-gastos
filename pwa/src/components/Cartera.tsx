"use client";

import { useState, useSyncExternalStore } from "react";
import {
  CATEGORIAS,
  type Estado,
  type Movimiento,
  type Periodo,
  type Tipo,
  actualizar,
  clavePeriodo,
  dinero,
  nuevoId,
  obtenerEstado,
  obtenerEstadoServidor,
  resumen,
  suscribir,
} from "@/lib/finanzas";
import { notificarSistema } from "@/lib/notificaciones";
import { useToast } from "./Toasts";
import { BarraEstado } from "./BarraEstado";

const fechaCorta = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function Cartera() {
  const estado = useSyncExternalStore(suscribir, obtenerEstado, obtenerEstadoServidor);
  const toast = useToast();

  if (!estado) return <Esqueleto />;

  /** Revisa el consumo del presupuesto y dispara la alerta nativa al cruzar 80 % y 100 %. */
  function revisarPresupuesto(e: Estado) {
    const r = resumen(e);
    const periodo = clavePeriodo(e.periodo);
    const nivel = r.porcentaje >= 100 ? 100 : r.porcentaje >= 80 ? 80 : 0;
    const previo = e.alerta.periodo === periodo ? e.alerta.nivel : 0;
    if (nivel === previo) return;

    actualizar((s) => ({ ...s, alerta: { periodo, nivel } }));
    if (nivel < previo) return; // Bajó el consumo: solo se rearma la alerta.

    const pct = Math.round(r.porcentaje);
    const titulo = nivel === 100 ? "Presupuesto superado" : "Alerta: 80 % del presupuesto consumido";
    const cuerpo = `Has gastado ${dinero(r.gastosPeriodo)} de ${dinero(e.presupuesto)} (${pct} %) este periodo.`;
    void notificarSistema(titulo, cuerpo);
    toast({ tipo: "peligro", titulo, mensaje: cuerpo });
  }

  function guardarMovimiento(m: Movimiento, editando: boolean) {
    const nuevo = actualizar((s) => ({
      ...s,
      movimientos: editando
        ? s.movimientos.map((x) => (x.id === m.id ? m : x))
        : [m, ...s.movimientos],
    }));
    if (editando) {
      toast({ tipo: "info", titulo: "Movimiento actualizado", mensaje: `${m.concepto} · ${dinero(m.monto)}` });
    } else if (m.tipo === "ingreso") {
      toast({ tipo: "exito", titulo: "Ingreso registrado", mensaje: `+${dinero(m.monto)} · ${m.concepto}` });
    } else {
      toast({ tipo: "gasto", titulo: "Gasto registrado", mensaje: `−${dinero(m.monto)} · ${m.concepto}` });
    }
    revisarPresupuesto(nuevo);
  }

  function eliminar(m: Movimiento) {
    const indice = estado!.movimientos.findIndex((x) => x.id === m.id);
    const nuevo = actualizar((s) => ({ ...s, movimientos: s.movimientos.filter((x) => x.id !== m.id) }));
    toast({
      tipo: "peligro",
      titulo: "Movimiento eliminado",
      mensaje: `${m.concepto} · ${dinero(m.monto)}`,
      accion: {
        texto: "Deshacer",
        alPulsar: () => {
          const restaurado = actualizar((s) => {
            const lista = [...s.movimientos];
            lista.splice(Math.min(indice, lista.length), 0, m);
            return { ...s, movimientos: lista };
          });
          toast({ tipo: "exito", titulo: "Movimiento restaurado" });
          revisarPresupuesto(restaurado);
        },
      },
    });
    revisarPresupuesto(nuevo);
  }

  function guardarPresupuesto(presupuesto: number, periodo: Periodo) {
    const nuevo = actualizar((s) => ({ ...s, presupuesto, periodo }));
    toast({
      tipo: "exito",
      titulo: "Presupuesto actualizado",
      mensaje: `Límite ${periodo}: ${dinero(presupuesto)}`,
    });
    revisarPresupuesto(nuevo);
  }

  return (
    <>
      <header className="bg-blue-900 text-white">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" className="size-9 rounded-md ring-1 ring-white/20" />
            <div className="leading-tight">
              <h1 className="text-lg font-semibold">Mi Cartera</h1>
              <p className="text-xs text-blue-200">Control de gastos personales</p>
            </div>
          </div>
          <BarraEstado />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6">
        <Resumen estado={estado} />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col gap-6">
            <FormularioMovimiento key="nuevo" alGuardar={guardarMovimiento} />
            <FormularioPresupuesto
              key={`${estado.presupuesto}-${estado.periodo}`}
              presupuesto={estado.presupuesto}
              periodo={estado.periodo}
              alGuardar={guardarPresupuesto}
            />
          </div>
          <ListaMovimientos
            movimientos={estado.movimientos}
            alEliminar={eliminar}
            alGuardar={guardarMovimiento}
          />
        </div>
      </main>
    </>
  );
}

// ---------------------------------------------------------------------------

function Resumen({ estado }: { estado: Estado }) {
  const r = resumen(estado);
  const pct = Math.min(r.porcentaje, 100);
  const nivel = r.porcentaje >= 100 ? "rojo" : r.porcentaje >= 80 ? "ambar" : "normal";
  const colorBarra = { normal: "bg-white", ambar: "bg-amber-400", rojo: "bg-red-400" }[nivel];
  const textoPeriodo = estado.periodo === "mensual" ? "este mes" : "esta semana";

  return (
    <section className="overflow-hidden rounded-lg bg-blue-700 text-white shadow-sm">
      <div className="grid gap-6 p-6 sm:grid-cols-[1.3fr_1fr] sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">Saldo disponible</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums sm:text-5xl">{dinero(r.restante)}</p>
          <p className="mt-1 text-sm text-blue-100">
            {r.restante >= 0 ? (
              <>
                Restante de {dinero(estado.presupuesto)} asignados {textoPeriodo}
              </>
            ) : (
              <>
                Excedido por <strong className="font-semibold">{dinero(-r.restante)}</strong> {textoPeriodo}
              </>
            )}
          </p>

          <dl className="mt-6 grid grid-cols-2 divide-x divide-blue-500 border-t border-blue-500 pt-4">
            <div className="pr-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-blue-200">Total ingresos</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{dinero(r.ingresos)}</dd>
            </div>
            <div className="pl-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-blue-200">Total egresos</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{dinero(r.gastos)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col justify-center rounded-md bg-blue-800 p-5">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Presupuesto {estado.periodo}
            </p>
            <p className="text-2xl font-semibold tabular-nums">{Math.round(r.porcentaje)} %</p>
          </div>
          <div
            role="progressbar"
            aria-label="Presupuesto consumido"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            className="mt-3 h-2 overflow-hidden rounded-sm bg-blue-950/60"
          >
            <div
              className={`h-full transition-[width] duration-500 ${colorBarra}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-blue-100">
            Gastado {textoPeriodo}: <strong className="font-semibold text-white">{dinero(r.gastosPeriodo)}</strong>{" "}
            de {dinero(estado.presupuesto)}
          </p>
        </div>
      </div>

      {nivel !== "normal" && (
        <div
          role="alert"
          className={`flex items-center gap-2 px-6 py-3 text-sm font-medium sm:px-7 ${
            nivel === "rojo" ? "bg-red-700 text-white" : "bg-amber-300 text-amber-950"
          }`}
        >
          <IconoAlerta />
          {nivel === "rojo"
            ? "Superaste el presupuesto asignado. Revisa tus gastos."
            : "Has consumido más del 80 % del presupuesto asignado."}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------

const claseInput =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20";

const claseTarjeta = "rounded-lg border border-slate-200 bg-white shadow-sm";

const claseEtiqueta = "flex min-w-0 flex-col gap-1 text-sm font-medium text-slate-700";

const claseBotonPrimario =
  "rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

function EncabezadoTarjeta({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
      {children}
    </div>
  );
}

const claseTitulo = "text-sm font-semibold uppercase tracking-wider text-slate-700";

function FormularioMovimiento({
  inicial,
  alGuardar,
  alCancelar,
}: {
  inicial?: Movimiento;
  alGuardar: (m: Movimiento, editando: boolean) => void;
  alCancelar?: () => void;
}) {
  const [tipo, setTipo] = useState<Tipo>(inicial?.tipo ?? "gasto");
  const [concepto, setConcepto] = useState(inicial?.concepto ?? "");
  const [monto, setMonto] = useState(inicial ? String(inicial.monto) : "");
  const [categoria, setCategoria] = useState(inicial?.categoria ?? CATEGORIAS.gasto[0]);
  const [error, setError] = useState("");

  function cambiarTipo(t: Tipo) {
    setTipo(t);
    if (!CATEGORIAS[t].includes(categoria)) setCategoria(CATEGORIAS[t][0]);
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const valor = Math.round(Number(monto) * 100) / 100;
    if (!concepto.trim()) return setError("Escribe un concepto.");
    if (!Number.isFinite(valor) || valor <= 0) return setError("El monto debe ser mayor a 0.");
    setError("");
    alGuardar(
      {
        id: inicial?.id ?? nuevoId(),
        concepto: concepto.trim(),
        monto: valor,
        tipo,
        categoria,
        fecha: inicial?.fecha ?? new Date().toISOString(),
      },
      Boolean(inicial)
    );
    if (!inicial) {
      setConcepto("");
      setMonto("");
    }
  }

  const editando = Boolean(inicial);

  const campos = (
    <div className="flex flex-col gap-4">
      <div
        className="grid grid-cols-2 overflow-hidden rounded-md border border-blue-700"
        role="radiogroup"
        aria-label="Tipo de movimiento"
      >
        {(["gasto", "ingreso"] as Tipo[]).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={tipo === t}
            onClick={() => cambiarTipo(t)}
            className={`py-2 text-sm font-semibold transition ${
              tipo === t ? "bg-blue-700 text-white" : "bg-white text-blue-700 hover:bg-blue-50"
            }`}
          >
            {t === "gasto" ? "Gasto" : "Ingreso"}
          </button>
        ))}
      </div>

      <label className={claseEtiqueta}>
        Concepto
        <input
          className={claseInput}
          value={concepto}
          maxLength={60}
          onChange={(e) => setConcepto(e.target.value)}
          placeholder={tipo === "gasto" ? "Ej. Pasaje del camión" : "Ej. Mesada semanal"}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className={claseEtiqueta}>
          Monto (MXN)
          <input
            className={`${claseInput} tabular-nums`}
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0.00"
          />
        </label>
        <label className={claseEtiqueta}>
          Categoría
          <select className={claseInput} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS[tipo].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="text-sm font-medium text-red-700">{error}</p>}

      <div className="flex gap-2">
        {alCancelar && (
          <button
            type="button"
            onClick={alCancelar}
            className="flex-1 rounded-md border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
        )}
        <button type="submit" className={`flex-1 ${claseBotonPrimario}`}>
          {editando ? "Guardar cambios" : tipo === "gasto" ? "Registrar gasto" : "Registrar ingreso"}
        </button>
      </div>
    </div>
  );

  if (editando) return <form onSubmit={enviar}>{campos}</form>;

  return (
    <form onSubmit={enviar} className={claseTarjeta}>
      <EncabezadoTarjeta>
        <h2 className={claseTitulo}>Nuevo movimiento</h2>
      </EncabezadoTarjeta>
      <div className="p-5">{campos}</div>
    </form>
  );
}

// ---------------------------------------------------------------------------

function FormularioPresupuesto({
  presupuesto,
  periodo,
  alGuardar,
}: {
  presupuesto: number;
  periodo: Periodo;
  alGuardar: (p: number, periodo: Periodo) => void;
}) {
  const [valor, setValor] = useState(String(presupuesto));
  const [per, setPer] = useState<Periodo>(periodo);
  const [error, setError] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.round(Number(valor) * 100) / 100;
    if (!Number.isFinite(n) || n <= 0) return setError("Ingresa un límite mayor a 0.");
    setError("");
    alGuardar(n, per);
  }

  return (
    <form onSubmit={enviar} className={claseTarjeta}>
      <EncabezadoTarjeta>
        <h2 className={claseTitulo}>Límite de presupuesto</h2>
      </EncabezadoTarjeta>
      <div className="flex flex-col gap-4 p-5">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className={claseEtiqueta}>
            Monto límite (MXN)
            <input
              className={`${claseInput} tabular-nums`}
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </label>
          <label className={claseEtiqueta}>
            Periodo
            <select className={claseInput} value={per} onChange={(e) => setPer(e.target.value as Periodo)}>
              <option value="semanal">Semanal</option>
              <option value="mensual">Mensual</option>
            </select>
          </label>
        </div>
        {error && <p className="text-sm font-medium text-red-700">{error}</p>}
        <button
          type="submit"
          className="rounded-md border border-blue-700 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
        >
          Actualizar presupuesto
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

type Filtro = "todos" | Tipo;

function ListaMovimientos({
  movimientos,
  alEliminar,
  alGuardar,
}: {
  movimientos: Movimiento[];
  alEliminar: (m: Movimiento) => void;
  alGuardar: (m: Movimiento, editando: boolean) => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const visibles = movimientos
    .filter((m) => filtro === "todos" || m.tipo === filtro)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <section className={claseTarjeta}>
      <EncabezadoTarjeta>
        <h2 className={claseTitulo}>
          Movimientos <span className="font-normal text-slate-400">({movimientos.length})</span>
        </h2>
        <div className="flex overflow-hidden rounded-md border border-slate-300 text-sm">
          {(
            [
              ["todos", "Todos"],
              ["gasto", "Gastos"],
              ["ingreso", "Ingresos"],
            ] as [Filtro, string][]
          ).map(([f, texto]) => (
            <button
              key={f}
              type="button"
              onClick={() => setFiltro(f)}
              aria-pressed={filtro === f}
              className={`border-l border-slate-300 px-3 py-1 font-medium first:border-l-0 ${
                filtro === f ? "bg-blue-700 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {texto}
            </button>
          ))}
        </div>
      </EncabezadoTarjeta>

      {visibles.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-slate-500">
          {movimientos.length === 0
            ? "Aún no hay movimientos registrados."
            : "No hay movimientos con este filtro."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {visibles.map((m) =>
            editandoId === m.id ? (
              <li key={m.id} className="bg-slate-50 p-5">
                <FormularioMovimiento
                  inicial={m}
                  alGuardar={(mm, ed) => {
                    alGuardar(mm, ed);
                    setEditandoId(null);
                  }}
                  alCancelar={() => setEditandoId(null)}
                />
              </li>
            ) : (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                <span
                  aria-hidden
                  className={`h-9 w-1 shrink-0 rounded-full ${m.tipo === "ingreso" ? "bg-blue-700" : "bg-slate-300"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{m.concepto}</p>
                  <p className="text-xs text-slate-500">
                    {m.categoria} · {fechaCorta.format(new Date(m.fecha))}
                  </p>
                </div>
                <p
                  className={`shrink-0 font-semibold tabular-nums ${
                    m.tipo === "ingreso" ? "text-blue-700" : "text-slate-900"
                  }`}
                >
                  {m.tipo === "gasto" ? "−" : "+"}
                  {dinero(m.monto)}
                </p>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditandoId(m.id)}
                    aria-label={`Editar ${m.concepto}`}
                    title="Editar"
                    className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                  >
                    <IconoLapiz />
                  </button>
                  <button
                    type="button"
                    onClick={() => alEliminar(m)}
                    aria-label={`Eliminar ${m.concepto}`}
                    title="Eliminar"
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <IconoPapelera />
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------

const propsIcono = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconoLapiz() {
  return (
    <svg {...propsIcono}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function IconoPapelera() {
  return (
    <svg {...propsIcono}>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
    </svg>
  );
}

function IconoAlerta() {
  return (
    <svg {...propsIcono} className="shrink-0">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function Esqueleto() {
  return (
    <>
      <div className="h-[68px] bg-blue-900" />
      <div className="mx-auto w-full max-w-5xl animate-pulse px-4 pt-6 sm:px-6">
        <div className="h-56 rounded-lg bg-blue-700/80" />
      </div>
    </>
  );
}
