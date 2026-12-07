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

const EMOJI: Record<string, string> = {
  Transporte: "🚌",
  Alimentos: "🍔",
  "Copias e impresiones": "🖨️",
  "Material escolar": "✏️",
  Entretenimiento: "🎮",
  Salud: "💊",
  Mesada: "👛",
  Trabajo: "💼",
  Beca: "🎓",
  Venta: "🏷️",
  Otros: "📦",
};

const fechaCorta = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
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
    const titulo = nivel === 100 ? "⚠️ Presupuesto superado" : "⚠️ Llevas el 80 % de tu presupuesto";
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
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192x192.png" alt="" className="size-10 rounded-xl shadow-sm" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Mi Cartera</h1>
            <p className="text-xs text-slate-500">Tus gastos, incluso sin internet</p>
          </div>
        </div>
        <BarraEstado />
      </header>

      <Resumen estado={estado} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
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
    </div>
  );
}

// ---------------------------------------------------------------------------

function Resumen({ estado }: { estado: Estado }) {
  const r = resumen(estado);
  const pct = Math.min(r.porcentaje, 100);
  const nivel = r.porcentaje >= 100 ? "rojo" : r.porcentaje >= 80 ? "ambar" : "verde";
  const colorBarra = { verde: "bg-emerald-400", ambar: "bg-amber-400", rojo: "bg-red-500" }[nivel];
  const textoPeriodo = estado.periodo === "mensual" ? "este mes" : "esta semana";

  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-900 text-white shadow-xl">
      <div className="grid gap-6 p-6 sm:grid-cols-[1.2fr_1fr] sm:p-8">
        <div>
          <p className="text-sm font-medium text-emerald-100">Saldo disponible</p>
          <p
            className={`mt-1 text-4xl font-bold tabular-nums tracking-tight sm:text-5xl ${
              r.saldo < 0 ? "text-red-200" : ""
            }`}
          >
            {dinero(r.saldo)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-xs text-emerald-100">↑ Total ingresos</p>
              <p className="text-lg font-semibold tabular-nums">{dinero(r.ingresos)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-xs text-emerald-100">↓ Total egresos</p>
              <p className="text-lg font-semibold tabular-nums">{dinero(r.gastos)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl bg-black/15 p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-medium text-emerald-100">Presupuesto {estado.periodo}</p>
            <p className="text-2xl font-bold tabular-nums">{Math.round(r.porcentaje)} %</p>
          </div>
          <div
            role="progressbar"
            aria-label="Presupuesto consumido"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            className="mt-3 h-3 overflow-hidden rounded-full bg-white/20"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${colorBarra}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-emerald-50">
            Gastado {textoPeriodo}: <strong className="tabular-nums">{dinero(r.gastosPeriodo)}</strong> de{" "}
            <span className="tabular-nums">{dinero(estado.presupuesto)}</span>
          </p>
          <p className="text-sm text-emerald-100">
            {r.restante >= 0 ? (
              <>Te quedan <strong className="tabular-nums">{dinero(r.restante)}</strong></>
            ) : (
              <>Te pasaste por <strong className="tabular-nums">{dinero(-r.restante)}</strong></>
            )}
          </p>
        </div>
      </div>

      {nivel !== "verde" && (
        <div
          role="alert"
          className={`px-6 py-3 text-sm font-medium sm:px-8 ${
            nivel === "rojo" ? "bg-red-600 text-white" : "bg-amber-400 text-amber-950"
          }`}
        >
          {nivel === "rojo"
            ? "⚠️ Superaste tu presupuesto. Revisa tus gastos antes de seguir."
            : "⚠️ Ya consumiste más del 80 % de tu presupuesto. ¡Cuida tus gastos!"}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------

const claseInput =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";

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

  return (
    <form
      onSubmit={enviar}
      className={editando ? "flex flex-col gap-3" : "flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200"}
    >
      {!editando && <h2 className="text-base font-semibold text-slate-900">Nuevo movimiento</h2>}

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Tipo">
        {(["gasto", "ingreso"] as Tipo[]).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={tipo === t}
            onClick={() => cambiarTipo(t)}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              tipo === t
                ? t === "gasto"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "bg-white text-emerald-700 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t === "gasto" ? "− Gasto" : "+ Ingreso"}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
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
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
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
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Categoría
          <select className={claseInput} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS[tipo].map((c) => (
              <option key={c} value={c}>
                {EMOJI[c]} {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex gap-2">
        {alCancelar && (
          <button
            type="button"
            onClick={alCancelar}
            className="flex-1 rounded-xl bg-slate-100 py-2.5 font-semibold text-slate-700 hover:bg-slate-200"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className={`flex-1 rounded-xl py-2.5 font-semibold text-white shadow-sm transition ${
            tipo === "gasto" ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {editando ? "Guardar cambios" : tipo === "gasto" ? "Registrar gasto" : "Registrar ingreso"}
        </button>
      </div>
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
    <form onSubmit={enviar} className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-base font-semibold text-slate-900">Límite de presupuesto</h2>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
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
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Periodo
          <select className={claseInput} value={per} onChange={(e) => setPer(e.target.value as Periodo)}>
            <option value="semanal">Semanal</option>
            <option value="mensual">Mensual</option>
          </select>
        </label>
      </div>
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <button
        type="submit"
        className="rounded-xl bg-slate-900 py-2.5 font-semibold text-white shadow-sm hover:bg-slate-700"
      >
        Actualizar presupuesto
      </button>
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
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">
          Movimientos <span className="text-slate-400">({movimientos.length})</span>
        </h2>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm">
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
              className={`rounded-lg px-3 py-1 font-medium ${
                filtro === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {texto}
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
          <p className="text-3xl">🧾</p>
          <p className="mt-2">
            {movimientos.length === 0
              ? "Aún no hay movimientos. Registra tu primer gasto o ingreso."
              : "No hay movimientos con este filtro."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100">
          {visibles.map((m) =>
            editandoId === m.id ? (
              <li key={m.id} className="py-3">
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
              <li key={m.id} className="group flex items-center gap-3 py-3">
                <span
                  aria-hidden
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-lg ${
                    m.tipo === "gasto" ? "bg-amber-50" : "bg-emerald-50"
                  }`}
                >
                  {EMOJI[m.categoria] ?? "📦"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{m.concepto}</p>
                  <p className="text-xs text-slate-500">
                    {m.categoria} · {fechaCorta.format(new Date(m.fecha))}
                  </p>
                </div>
                <p
                  className={`shrink-0 font-semibold tabular-nums ${
                    m.tipo === "gasto" ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {m.tipo === "gasto" ? "−" : "+"}
                  {dinero(m.monto)}
                </p>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditandoId(m.id)}
                    aria-label={`Editar ${m.concepto}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => alEliminar(m)}
                    aria-label={`Eliminar ${m.concepto}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    🗑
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

function Esqueleto() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse px-4 pt-6 sm:px-6">
      <div className="mb-5 h-10 w-48 rounded-xl bg-slate-200" />
      <div className="h-56 rounded-3xl bg-slate-200" />
    </div>
  );
}
