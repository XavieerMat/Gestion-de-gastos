// Modelo de datos y almacén local (localStorage) de la cartera.
// Se expone como "external store" para usarlo con useSyncExternalStore,
// así la app funciona 100 % sin conexión y sin errores de hidratación.

export type Tipo = "ingreso" | "gasto";
export type Periodo = "semanal" | "mensual";

export interface Movimiento {
  id: string;
  concepto: string;
  monto: number;
  tipo: Tipo;
  categoria: string;
  fecha: string; // ISO
}

export interface Estado {
  presupuesto: number;
  periodo: Periodo;
  movimientos: Movimiento[];
  /** Último nivel de alerta nativa enviado (80 o 100) y el periodo al que pertenece. */
  alerta: { periodo: string; nivel: 0 | 80 | 100 };
}

export const CATEGORIAS: Record<Tipo, string[]> = {
  gasto: [
    "Transporte",
    "Alimentos",
    "Copias e impresiones",
    "Material escolar",
    "Entretenimiento",
    "Salud",
    "Otros",
  ],
  ingreso: ["Mesada", "Trabajo", "Beca", "Venta", "Otros"],
};

const CLAVE = "cartera-pwa:v1";

const INICIAL: Estado = {
  presupuesto: 2000,
  periodo: "mensual",
  movimientos: [],
  alerta: { periodo: "", nivel: 0 },
};

let cache: Estado | null = null;
const oyentes = new Set<() => void>();

function leer(): Estado {
  if (cache) return cache;
  try {
    const crudo = localStorage.getItem(CLAVE);
    cache = crudo ? { ...INICIAL, ...(JSON.parse(crudo) as Partial<Estado>) } : INICIAL;
  } catch {
    cache = INICIAL;
  }
  return cache;
}

export function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  // Sincroniza entre pestañas / ventana instalada.
  const alCambiarStorage = (e: StorageEvent) => {
    if (e.key === CLAVE) {
      cache = null;
      oyente();
    }
  };
  window.addEventListener("storage", alCambiarStorage);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alCambiarStorage);
  };
}

export const obtenerEstado = leer;
export const obtenerEstadoServidor = (): Estado | null => null;

export function actualizar(cambio: (previo: Estado) => Estado): Estado {
  cache = cambio(leer());
  try {
    localStorage.setItem(CLAVE, JSON.stringify(cache));
  } catch {
    // Almacenamiento lleno o bloqueado: se conserva en memoria.
  }
  oyentes.forEach((o) => o());
  return cache;
}

export function nuevoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Inicio del periodo actual (lunes para semanal, día 1 para mensual). */
export function inicioPeriodo(periodo: Periodo, hoy = new Date()) {
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (periodo === "mensual") d.setDate(1);
  else d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Identificador del periodo, para no repetir alertas dentro del mismo periodo. */
export function clavePeriodo(periodo: Periodo, hoy = new Date()) {
  return `${periodo}:${inicioPeriodo(periodo, hoy).toISOString().slice(0, 10)}`;
}

export function resumen(estado: Estado, hoy = new Date()) {
  const desde = inicioPeriodo(estado.periodo, hoy).getTime();
  let ingresos = 0;
  let gastos = 0;
  let ingresosPeriodo = 0;
  let gastosPeriodo = 0;
  for (const m of estado.movimientos) {
    const enPeriodo = new Date(m.fecha).getTime() >= desde;
    if (m.tipo === "ingreso") {
      ingresos += m.monto;
      if (enPeriodo) ingresosPeriodo += m.monto;
    } else {
      gastos += m.monto;
      if (enPeriodo) gastosPeriodo += m.monto;
    }
  }
  const porcentaje =
    estado.presupuesto > 0 ? (gastosPeriodo / estado.presupuesto) * 100 : 0;
  return {
    saldo: ingresos - gastos,
    ingresos,
    gastos,
    ingresosPeriodo,
    gastosPeriodo,
    restante: estado.presupuesto - gastosPeriodo,
    porcentaje,
  };
}

const formato = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
export const dinero = (n: number) => formato.format(n);
