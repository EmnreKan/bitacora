# CLAUDE.md — guía para continuar el desarrollo de Bitácora

Este documento es para el próximo agente o desarrollador. Léelo completo antes de cambiar código.

## 1. Qué es

Bitácora es una PWA personal de seguimiento nutricional, local-first, pensada para usarse en México siguiendo el plan de un nutriólogo (objetivos que captura el usuario, nunca calculados por la app). Todo el texto de la interfaz va en español de México, con unidades métricas y montos en MXN.

**Rama con la versión más reciente:** `main`.

## 2. Comandos

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala dependencias exactas |
| `npm run dev` | Vite en modo desarrollo (`http://localhost:5173`) |
| `npm run build` | `tsc -b` (tipos estrictos) y luego `vite build` hacia `dist/` |
| `npm run preview` | Sirve `dist/` |
| `npx tsc --noEmit` | Solo revisa tipos |
| `python scripts/e2e/flow.py` | Prueba de flujo en Chromium headless (requiere `npm run build` antes) |
| `python scripts/e2e/screens.py` | Capturas en móvil (390×844) y escritorio (1440×900) |

No hay ESLint ni pruebas unitarias configuradas todavía (ver pendientes).

## 3. Arquitectura y tecnologías

- **React 18 + TypeScript estricto + Vite 5.** El alias `@/` apunta a `src/`, configurado en `vite.config.ts` y `tsconfig.json`.
- **Tailwind CSS 3.** Los colores salen de variables CSS en canales RGB (`rgb(var(--brand) / <alpha-value>)`), así que funcionan los modificadores de opacidad. Solo se generan las opacidades de la escala por defecto (`/10`, `/15`, `/20`…) o valores arbitrarios (`bg-brand/[0.06]`). Un `/12` no genera ninguna clase.
- **Componentes estilo shadcn/ui, escritos a mano** en `src/components/ui.tsx` sobre Radix: Dialog para las hojas, Switch y DropdownMenu. No se usó el CLI de shadcn.
- **Iconos:** `lucide-react` 0.460. `LineChart`, `BarChart3` y `MoreHorizontal` no existen en esta versión: usa `ChartLine`, `ChartColumn` y `Ellipsis`.
- **Gráficas:** Recharts 2.13. Está deprecado en favor de v3; ver pendientes.
- **Animación:** Framer Motion, con `MotionConfig reducedMotion="user"` en `App.tsx`. Las hojas usan keyframes CSS de `index.css`.
- **Estado:** Zustand.
  - `src/store/store.ts` guarda los datos persistentes y sus acciones. Usa `persist` sobre IndexedDB (`idb-keyval`) con la clave `bitacora-v1`, versión 1. `partialize` descarta funciones y `hydrated`; `merge` rellena los `settings` con valores por defecto.
  - `src/lib/ui-store.ts` guarda el estado efímero: fecha seleccionada, qué hoja está abierta y el contexto de la hoja de alimentos.
- **Cálculos derivados:** funciones puras en `src/store/calc.ts` (reciben `DataState`). Ahí están totales del día, objetivos, series diarias, promedios móviles, adherencia, gasto, rachas, peso y tendencia. No dupliques esta lógica en los componentes.
- **Rutas:** hash simple sin router (`#resumen`, `#nutricion`, `#suplementos`, `#planificador`, `#analisis`, `#perfil`) en `useRoute()` de `src/components/AppShell.tsx`. No uses `#/ruta`: en la vista previa de claude.ai solo se sincroniza `#nombre`.
- **Diseño adaptable:** barra inferior con botón + en móvil; barra lateral fija de 248 px desde `md` (768 px).
- **PWA:** `vite-plugin-pwa` en modo `generateSW` con `base: "./"`. `main.tsx` registra `./sw.js` solo en HTTPS y fuera de hosts de claude o anthropic. El manifest está en `vite.config.ts` y los íconos en `public/`.
- **Integraciones externas, opcionales y solo desde el cliente:**
  - `src/lib/off.ts`: Open Food Facts (búsqueda por texto en `cgi/search.pl` y búsqueda por código de barras en `api/v2/product`). Convierte g a mg o µg según el nutriente.
  - Escáner de código con `BarcodeDetector` y `getUserMedia`, solo donde el navegador lo soporta. Si no, el código se escribe a mano.
- **Recordatorios:** `src/lib/ics.ts` genera un `.ics` con `RRULE` diaria o semanal y `VALARM`. Sustituye a las notificaciones push, que necesitarían un servidor.
- **Búsqueda:** `src/lib/search.ts`. Normaliza acentos, quita palabras vacías, aplica Levenshtein acotado por token y da puntos extra a coincidencias de frase y a alimentos propios.

### Estructura de carpetas

```
src/
  App.tsx                 shell, tema, bienvenida, ErrorBoundary por ruta, hojas globales
  main.tsx                arranque y registro del service worker
  index.css               tokens de diseño (claro/oscuro), animaciones
  components/
    AppShell.tsx          navegación (sidebar/bottom nav), useRoute, PageTitle, Logo
    ui.tsx                Button, Card, Sheet, Segmented, Switch, Field/Input/Select, Ring, Bar, Badge, Toaster, EmptyState, Stat
  data/
    nutrients.ts          catálogo de nutrientes, referencias por defecto, add/scale de nutrientes
    foods.ts              base de ~90 alimentos por 100 g (crudo/cocido por separado)
    recipes.ts            ~38 platillos mexicanos calculados por receta; exporta CATALOG = base + recetas
  store/
    types.ts              tipos persistentes (ver sección 6)
    store.ts              Zustand + persistencia + acciones
    calc.ts               cálculos puros y selectores
    demo.ts               generador determinista de datos demo
  lib/
    utils.ts              cn, uid, fechas (date-fns, es), fmt/fmtFixed/money (es-MX), CSV, descarga
    ui-store.ts           estado de interfaz
    search.ts, off.ts, ics.ts
  features/
    overview/Overview.tsx
    nutrition/Nutrition.tsx, FoodSheet.tsx (buscar, porción, alimento propio, receta, código de barras)
    supplements/Supplements.tsx, SupplementForm.tsx
    planner/Planner.tsx
    analytics/Analytics.tsx
    profile/Profile.tsx
    shared/QuickSheets.tsx (DateStrip, agua, peso, checklist de suplementos), charts.tsx (ChartCard, tooltip, ejes)
scripts/e2e/              pruebas Playwright en Python
.github/workflows/        despliegue a GitHub Pages
```

## 4. Sistema de diseño e identidad visual

- **Nombre:** Bitácora. **Logo:** anillo de progreso esmeralda con una hoja (`public/icon-*.png`, componente `Logo`).
- **Tema principal oscuro** (clase `dark` en `<html>`, que es el valor por defecto), con tema claro y modo sistema opcionales. El tema se guarda en `settings.theme` y en `localStorage["bitacora.theme"]`; un script en `index.html` lo aplica antes del primer pintado para evitar el parpadeo.
- **Tokens** (`src/index.css`), como canales RGB:

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `bg` | #0B0C0E | #F6F6F4 | fondo grafito |
| `surface` | #141518 | #FFFFFF | tarjetas |
| `raised` | #1C1D21 | #F1F1EF | controles, chips |
| `line` | #26272C | #E4E4E0 | bordes, pistas |
| `ink` / `muted` / `faint` | #EDEDEF / #9A9BA3 / #68696F | #111214 / #5F6068 / #96979E | texto |
| `brand` | #10B981 | #059669 | esmeralda: calorías, acciones primarias, cumplimiento |
| `protein` | #EF5A6F | #E0294F | proteína |
| `fat` | #9B7BF2 | #7C4DEB | grasa |
| `carbs` | #CC8B12 | #B7791F | carbohidratos |
| `fiber` | #1FA896 | #0E9384 | fibra |
| `water` | #4C8DF6 | #2563EB | agua |
| `micro` | #E879F9 | #C026D3 | vitaminas y minerales |
| `warn` / `danger` | #F5A524 / #F2555A | #B45309 / #DC2626 | solo para estados: inventario bajo, caducidad, borrar |

- **Paleta de macros validada para daltonismo** en ambos temas (contraste ≥3:1 con la superficie y separación CVD ≥8 entre vecinos) **con el orden P, G, C, Fibra**. Ese orden sigue el de MacroFactor. Si lo cambias o agregas series, vuelve a validar: el orden proteína-carbohidratos queda por debajo del umbral.
- `warn` y `danger` se reservan para estados y siempre van con icono y texto. No se usa rojo para "te pasaste de calorías": la app no castiga ni culpa al usuario.
- **Tipografía:** Geist Variable (`@fontsource-variable/geist`, empaquetada para funcionar sin conexión) con números tabulares. Títulos de 26 a 30 px con `tracking-tight`, texto de 14 a 15 px, etiquetas de 12 a 13 px.
- **Forma:** tarjetas `rounded-2xl` con borde de 1 px y sombra sutil (`shadow-card`). Controles de 44 px de alto como mínimo y chips de 32 px.
- **Gráficas:** rejilla horizontal tenue, ejes sin líneas, barras con extremos redondeados de 4 px, líneas de 2 px, tooltips propios (`ChartTooltip`), leyenda cuando hay dos series o más y botón «ver tabla» en cada `ChartCard`. Nunca dos ejes Y. Los días sin registro no se dibujan como cero.
- **Microinteracciones:** anillos y barras animados, brillo al completar un anillo (`Ring`), `pop` al marcar una toma, `layoutId` en `Segmented` y toasts.
- **Tono del texto:** español de México en segunda persona, directo y sin culpa. Nada de emojis como iconos.

## 5. Funcionalidades implementadas

- **Resumen:** saludo, racha de días registrando, interruptor entreno/descanso por día, navegación entre días, anillo de calorías restantes, barras de macros contra objetivo, azúcares, sodio contra límite y número de comidas, % de calorías estimadas, mosaicos (agua con +250 ml, suplementos con progreso y siguiente toma, peso con delta de 7 días y mini tendencia, objetivos del día), acciones rápidas en móvil, gráfica de 7 días con línea de objetivo y días faltantes en gris, comidas del día. Aviso para definir objetivos si no hay.
- **Nutrición:** tira semanal de fechas, total del día, 7 comidas (antes y después de entrenar solo en días de entreno o si tienen registros), alta, edición y borrado, alimentos planificados (borde punteado y botón para marcarlos como consumidos), menú por comida (copiar de ayer, duplicar en otro día, guardar como plantilla, marcar planificados) y detalle de micronutrientes y omega-3 (comida contra suplemento).
- **Hoja de alimentos (`FoodSheet`):** elegir comida; buscar en la base, recetas y alimentos propios; pestañas de recientes, favoritos, mis alimentos y platillos; Open Food Facts; código de barras; editor de porción (porciones o gramos/ml, ± de 0.5, vista previa de nutrientes, ingredientes de la receta, hora, comida, interruptor de planificado); formulario de alimento propio (por porción o por 100, validación y aviso si las kcal no cuadran con los macros); constructor de recetas (ingredientes, porciones, totales por porción).
- **Suplementos:** alertas de reposición y caducidad, checklist de tomas, tabla de ingredientes activos del día (suplementos + comida + total, más los ingredientes propios como la creatina), costos mensual y diario, y tarjetas por suplemento (ingredientes, % de omega-3 real contra aceite total, dosis, costos, inventario con días restantes, caducidad, últimos 14 días). Menú para editar, registrar compra, ver historial (y deshacer tomas), pausar o reanudar y eliminar. El formulario tiene plantillas de Omega-3, creatina, whey, magnesio, vitamina D y multivitamínico, con valores de ejemplo editables.
- **Planificador:** semana con tarjetas por día (plan, real, tipo de día), detalle del día por comida (agregar planificado, marcar como consumido, quitar), aplicar plantilla, plan contra real, plantillas (usar, borrar) y lista de compras semanal con recetas desglosadas en ingredientes, casillas y botón de copiar.
- **Análisis:** periodos de 7, 14, 30 y 90 días o personalizado; KPIs; calorías y proteína con promedio móvil de 7, 14, 30 o 90 días y objetivo escalonado; distribución de macros (semanal si el periodo pasa de 45 días); micronutrientes como % de la referencia; tabla de objetivos contra resultados; peso con tendencia y meta; adherencia por suplemento; gasto mensual de 6 meses; calendario de consistencia de 26 semanas; comparativas de semana y mes. Cada gráfica tiene vista de tabla.
- **Perfil:** objetivos por tipo de día (con «copiar de entreno» y revisión de kcal contra macros), semana tipo, nombre, peso meta, tema, referencias de micronutrientes (restaurables), recordatorios `.ics`, CSV (diario, suplementos, peso, agua), respaldo e importación JSON, datos demo (cargar o eliminar), borrar todo (escribiendo «BORRAR») y textos de privacidad y fuentes.
- **Global:** registro rápido (FAB en móvil y panel en escritorio), hojas de agua, peso y suplementos, toasts, ErrorBoundary por ruta, vuelta automática a «hoy» al cambiar de día, aviso de vista previa en hosts de claude, banner de datos demo.

## 6. Estructura de la base de datos

Es local: IndexedDB, base `keyval-store` de idb-keyval, una sola clave `bitacora-v1` con el JSON de Zustand persist (`{ state, version: 1 }`). Los tipos están en `src/store/types.ts`.

```
DataState
├─ entries: LogEntry[]          registros de alimentos (reales y planificados)
│    id, date "YYYY-MM-DD", time "HH:mm", meal MealKey, foodId,
│    food: FoodSnapshot { name, brand?, unit "g"|"ml", per100: Nutrients, quality "estimado"|"etiqueta", state },
│    grams (g o ml totales), qty (núm. de porciones), servingLabel, planned?, demo?, createdAt
├─ water: WaterEntry[]          id, date, time, ml, demo?
├─ weights: WeightEntry[]       id, date (único por fecha), kg, demo?
├─ supplements: Supplement[]
│    id, brand, name, form, servingLabel, totalPerServing? { amount, unit, label },
│    ingredients: SuppIngredient[] { key: NutrientKey|"custom", name, amount, unit "mg"|"g"|"µg"|"UI"|"kcal" },
│    dosePerIntake, times ["HH:mm"], days [0..6] (0 = domingo), startDate, expiryDate?,
│    price? (MXN), servingsPerContainer?, inventory (porciones), reorderDays, active, notes?, demo?, createdAt
├─ suppLogs: SuppLog[]          id, suppId, date, time, servings, slot? ("HH:mm" programado), demo?
├─ purchases: Purchase[]        id, suppId, date, price, servings, demo?
├─ templates: Template[]        id, name, items: TemplateItem[] (foodId, food, grams, qty, servingLabel, meal), createdAt, demo?
├─ customFoods: Food[]          alimentos y recetas propias y productos de Open Food Facts usados
├─ favorites: string[]          foodIds
├─ dayTypes: Record<date, "entreno"|"descanso">   ajustes por día; si no hay, se usa settings.weekPattern
└─ settings: Settings
     name, theme "dark"|"light"|"system",
     targets: { entreno: Targets, descanso: Targets }   (Targets: kcal, protein, fat, carbs, fiber, water ml, sodium mg)
     targetsDemo?, weekPattern: DayType[7], microRefs: Partial<Record<NutrientKey, number>>,
     goalWeight?, reminders { water, meals, mealTimes[3], supplements }, onboarded
```

**Catálogo (no persistido, en código):** `Food { id, name, brand?, category, state "crudo"|"cocido"|"listo"|"platillo", unit, per100: Nutrients, servings: {label, g}[], aliases?, quality, source "base"|"receta"|"propio"|"off", ingredients? }`. Los ids de la base son *kebab-case* (`pechuga-cocida`), las recetas llevan el prefijo `r-` (`r-enmoladas`), los alimentos propios `u-` y los de Open Food Facts `off-<código>`. Dentro de una receta, un ingrediente puede apuntar a otra receta por su id **sin** prefijo (por ejemplo `pechuga-empanizada`). Al resolverlo, busca también `"r-" + id`.

**Nutrientes** (`src/data/nutrients.ts`): `kcal, protein, carbs, fat, fiber, sugar` (g), `sodium, calcium, iron, potassium, magnesium, vitC` (mg), `vitD, vitB12` (µg), `epa, dha, dpa` (mg). Un nutriente sin dato queda como `undefined`, nunca como 0.

**Reglas de negocio que deben conservarse:**

1. Los registros guardan un **snapshot** del alimento: si cambia la base, el historial no cambia.
2. Los planificados (`planned: true`) no cuentan en los totales reales (`dayTotals(…, "real")`).
3. Los suplementos suman nutrientes a los totales del día (`suppNutrients`). Conversiones: g, mg y µg entre sí; UI a µg solo para vitamina D (× 0.025). Los ingredientes `custom` (como la creatina) no son nutrientes y se muestran aparte.
4. Registrar una toma descuenta inventario y borrarla lo devuelve. Una compra suma inventario, excepto la compra inicial al crear el suplemento (`addPurchase(p, false)`).
5. **Los días sin registro no son cero:** promedios y promedios móviles usan solo días con registro (`rolling`, `avg`, `averageNutrients`).
6. Cumplimiento de objetivos (`goalsForDay`): calorías dentro de ±10 %, proteína ≥95 %, fibra ≥90 %, agua ≥95 % y suplementos al 100 %. Sin objetivo o sin datos, el resultado es `null` y no cuenta.
7. La app no calcula calorías ni dosis por su cuenta: todos los objetivos los captura el usuario. Las referencias de micronutrientes son IDR de NASEM para un hombre de 19 a 30 años y se pueden editar.
8. Los datos demo llevan `demo: true` (y `settings.targetsDemo`); `clearDemo` los elimina sin tocar los datos reales.

## 7. Funcionalidades pendientes

En orden sugerido:

1. **Sincronizar con GitHub y desplegar.** El repositorio está listo en local, en la rama `main`; falta configurar el remoto (ver sección 9).
2. **Administrar alimentos propios y recetas:** hoy se crean, pero no hay pantalla para editarlos o borrarlos. La acción `deleteCustomFood` existe y le falta interfaz.
3. **Editar plantillas** (hoy solo se crean y se borran) y guardar plantillas de un día completo desde el Planificador.
4. **Migraciones de persistencia:** si cambia la forma de `DataState`, sube `version` en `persist` y agrega `migrate`.
5. **Importar CSV** (hoy solo se importa el respaldo JSON) y, opcionalmente, los respaldos de la app anterior «Mis comidas» (`mc.*`).
6. **Sincronización opcional en la nube** (Supabase u otra) con cuenta. Debe ser opcional y respetar la privacidad; hoy todo es local.
7. **Notificaciones push reales** (requieren servidor y VAPID). Hoy se usa el `.ics`.
8. **Separar el bundle en chunks** (~1 MB, ~300 KB gzip): carga diferida de Análisis y Recharts con `React.lazy`.
9. **Migrar a Recharts 3** y revisar los cambios de API en tooltips y `Cell`.
10. **ESLint, Prettier y pruebas unitarias** (Vitest) para `calc.ts`, `search.ts` y `ics.ts`.
11. **Ampliar micronutrientes en la base** (muchos alimentos no traen vitamina D, B12, etc.) y agregar más platillos y productos mexicanos.
12. **Mejoras de UX:** arrastrar y soltar en el Planificador, guardar las casillas de la lista de compras, proyección de peso, tendencia por composición corporal y edición de registros de agua desde el Resumen.
13. **Accesibilidad de las gráficas con teclado** (hoy los tooltips son de mouse o toque; la tabla funciona como alternativa).

## 8. Errores y limitaciones conocidos

- **Open Food Facts no se probó de punta a punta:** el entorno de desarrollo bloquea la red. Se asume CORS abierto en `world.openfoodfacts.org`. Verifícalo en un dispositivo real (búsqueda y código de barras) y maneja otros formatos de energía si aparecen.
- **`BarcodeDetector`** solo existe en navegadores basados en Chromium. En otros, el botón de escanear no aparece y el código se escribe a mano.
- **Vista previa en claude.ai:** el almacenamiento puede no ser permanente y el service worker no se registra a propósito. Para uso diario, la app se instala desde GitHub Pages.
- **Rendimiento de `dailySeries`:** es O(días × registros) y llama a `dayTotals` dos veces por día (directo y vía `goalsForDay`). Va bien hasta varios cientos de días; si crece, indexa los registros por fecha (Map) y memoriza.
- **Fechas:** todo usa cadenas `YYYY-MM-DD` en hora local y los helpers de `lib/utils.ts` (date-fns `parseISO`). No uses `new Date("YYYY-MM-DD")`: lo interpreta como UTC y en México lo corre al día anterior.
- **La lista de compras** no guarda el estado de sus casillas.
- **El calendario de consistencia** está fijo en 26 semanas y no sigue el filtro de periodo.
- **La línea de objetivo** en Análisis es escalonada porque los objetivos cambian por tipo de día; es intencional.
- **Los valores nutrimentales son aproximados:** recetas típicas y tablas redondeadas, marcados como «estimado». Solo los datos capturados de etiqueta u Open Food Facts se marcan como «etiqueta».
- **Recharts 2.x** muestra un aviso de deprecación al instalar; no afecta el funcionamiento.
- **Un solo usuario por dispositivo y navegador;** no hay perfiles múltiples.

## 9. Instrucciones para continuar

1. `npm ci`, luego `npm run dev`. Antes de cada commit: `npm run build` (incluye la revisión de tipos) y `python scripts/e2e/flow.py`.
2. **Convenciones:**
   - Todo texto visible en es-MX.
   - Formatea números con `fmt`, `fmtFixed` y `money` de `lib/utils.ts`; nunca con `toFixed` directo en la interfaz.
   - Fechas con los helpers de `lib/utils.ts`.
   - Usa los componentes de `components/ui.tsx`: `Sheet` para formularios, `toast` para confirmaciones.
   - La lógica de datos va en `store/calc.ts` como funciones puras, no en los componentes.
   - Las acciones que modifican datos van en `store/store.ts`.
   - Colores solo por token (`text-protein`, `rgb(var(--fat))`), nunca hex en componentes.
3. **Para agregar un nutriente:** agrégalo a `NutrientKey` y `NUTRIENTS` en `data/nutrients.ts`; si va en la tabla base, súmalo a `COLS` en `data/foods.ts` al final para no desfasar las columnas; mapéalo en `lib/off.ts` y, si aplica, en `MICRO_KEYS` o `DEFAULT_MICRO_REFS`.
4. **Para agregar alimentos:** agrega filas a `ROWS` en `data/foods.ts` (valores por 100 g o ml en el orden de `COLS`) o recetas a `DEFS` en `data/recipes.ts` (ingredientes en gramos).
5. **Si cambias la forma de los datos persistidos:** sube la versión y escribe `migrate`. Nunca borres campos que los respaldos existentes ya traen.
6. **Git:** trabaja en ramas desde `main` y fusiona a `main` para desplegar (el flujo de Pages corre en cada push a `main`).

### Estado del repositorio

- Rama: **`main`** (única). Todo el código está en el commit más reciente de `main`.
- Remoto: **todavía no configurado.** En esta sesión GitHub no estaba conectado, así que el repositorio quedó en local y se entregó como zip con su historial de git (`.git`). Para publicarlo:

```bash
git remote add origin https://github.com/USUARIO/REPO.git
git push -u origin main
```

Después, en **Settings → Pages**, elige **GitHub Actions**.
