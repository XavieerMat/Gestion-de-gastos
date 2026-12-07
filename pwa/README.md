# Mi Cartera · Gestión de gastos (PWA con Next.js)

Cartera digital personal que funciona **100 % sin conexión**, guarda todo en `localStorage`
y avisa al usuario cuando se acerca a su límite de gasto semanal o mensual.

## Cómo se cumple cada requerimiento

| Requerimiento | Dónde está |
|---|---|
| **1. CRUD offline**: presupuesto límite (por defecto $2,000.00 MXN, semanal o mensual), movimientos con Concepto, Monto, Tipo y Categoría; alta, edición y borrado (con «Deshacer») | `src/components/Cartera.tsx` |
| Saldo disponible, total de ingresos, total de egresos y barra con el % de presupuesto consumido | `Resumen` en `Cartera.tsx`, cálculos en `src/lib/finanzas.ts` |
| Persistencia en `localStorage` (clave `cartera-pwa:v1`) | `src/lib/finanzas.ts` |
| **2. Toasts** no bloqueantes que desaparecen a los 3 s: verde para ingresos y presupuesto, ámbar para gastos, rojo para borrados y alertas | `src/components/Toasts.tsx` |
| **3. Notification API**: botón «Activar alertas» que pide el permiso sin bloquear la app si se deniega | `src/components/BarraEstado.tsx`, `src/lib/notificaciones.ts` |
| Al llegar al **80 %** (y otra vez al 100 %), la página envía un mensaje al **Service Worker** y este llama a `showNotification` | `revisarPresupuesto` en `Cartera.tsx` → `public/sw.js` |
| **4. Manifiesto** e íconos | `src/app/manifest.ts`, `public/icon-*.png` |
| **Service Worker** con caché offline (precarga y caché de `/_next/static`) | `public/sw.js`, registrado en `src/components/RegistroSW.tsx` |
| Indicador **En línea / Modo offline** y botón personalizado **Instalar app** (`beforeinstallprompt`) | `src/components/BarraEstado.tsx` |

> El Service Worker se registra **solo en producción** (`npm run build && npm start`), para no
> guardar en caché el servidor de desarrollo.

## Ejecutar en local

```bash
npm install
npm run build
npm start          # http://localhost:3000
```

`localhost` cuenta como origen seguro, así que el Service Worker, la instalación y las notificaciones
también funcionan ahí.

## Desplegar con HTTPS (Vercel)

1. Sube el proyecto a un repositorio de GitHub.
2. En <https://vercel.com/new> importa el repositorio. Vercel detecta Next.js solo; no hace falta configurar nada.
3. Al terminar te da un dominio `https://<proyecto>.vercel.app` con HTTPS activo.

También puedes usar la CLI: `npx vercel` (vista previa) y `npx vercel --prod` (producción).

## Guion de la demostración (entregable)

1. Abre la URL HTTPS en Chrome para Android (o en un emulador) y espera a que cargue una vez.
2. Pulsa **🔔 Activar alertas** y acepta el permiso.
3. Pulsa **⬇ Instalar app** (o menú ⋮ → *Instalar app*). Ábrela desde la pantalla de inicio.
4. Activa el **modo avión**. El indicador cambia a **Modo offline** y aparece un Toast.
5. Cierra la app por completo y vuelve a abrirla: debe cargar sin conexión.
6. Registra un gasto (p. ej. «Copias», $1,700.00): aparece el **Toast ámbar** «Gasto registrado».
7. Como supera el 80 % de $2,000.00, aparece la **notificación nativa** del sistema
   «⚠️ Llevas el 80 % de tu presupuesto», además del aviso dentro de la app.
8. Registra otro gasto para pasar del 100 %: llega una segunda notificación, «Presupuesto superado».

Las alertas se envían una vez por nivel (80 % y 100 %) dentro de cada periodo. Si borras gastos y
el consumo baja del umbral, la alerta vuelve a activarse.
