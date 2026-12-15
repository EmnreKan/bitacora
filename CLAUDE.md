# CLAUDE.md — guía para continuar el desarrollo de Bitácora

Este documento es para el próximo agente o desarrollador. Léelo completo antes de cambiar código.

## 1. Qué es

Bitácora es una PWA personal de seguimiento nutricional, local-first, pensada para usarse en México. Los objetivos pueden venir del nutriólogo, de la propia persona o de una **estimación de la app** (Fase 2B), siempre marcada como tal y editable. Todo el texto de la interfaz va en español de México, con unidades métricas y montos en MXN.

**Rama con la versión más reciente:** `main` (incluye la Fase 1: estabilidad y confiabilidad). La Fase 2A (diseño, temas, Bro & Bun) ya está en `main` (`docs/fase-2a.md`). La **Fase 2B** (perfil y primer uso) está en `phase-2b-user-profile`, sin fusionar (`docs/fase-2b.md`).

## 2. Comandos

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala dependencias exactas |
| `npm run dev` | Vite en modo desarrollo (`http://localhost:5173`) |
| `npm run build` | `tsc -b` (tipos estrictos) y luego `vite build` hacia `dist/` |
| `npm run preview` | Sirve `dist/` |
| `npx tsc --noEmit` | Solo revisa tipos |
| `npm test` | Pruebas unitarias con Vitest (`tests/`) |
| `python scripts/e2e/flow.py` | Prueba de flujo en Chromium headless con verificaciones; sale con código 1 si algo falla (requiere `npm run build` antes) |
| `python scripts/e2e/profile.py` | Fase 2B: primer uso, perfil, unidades, migración v2→v3, respaldos con perfil, historial de objetivos y sin conexión |
| `python scripts/e2e/screens.py` | Capturas en móvil (390×844) y escritorio (1440×900) |

No hay ESLint todavía (ver pendientes). `tsconfig.tsbuildinfo` se genera en cada compilación y está en `.gitignore`.

## 3. Arquitectura y tecnologías

- **React 18 + TypeScript estricto + Vite 5.** El alias `@/` apunta a `src/`, configurado en `vite.config.ts` y `tsconfig.json`.
- **Tailwind CSS 3.** Los colores salen de `src/design/tokens.css` como canales RGB (`rgb(var(--primary) / <alpha-value>)`), así que funcionan los modificadores de opacidad. Solo se generan las opacidades de la escala por defecto (`/10`, `/15`, `/20`…) o valores arbitrarios (`bg-primary/[0.06]`). Un `/12` no genera ninguna clase.
- **Componentes estilo shadcn/ui, escritos a mano** en `src/components/ui.tsx` sobre Radix: Dialog para las hojas, Switch y DropdownMenu. No se usó el CLI de shadcn.
- **Iconos:** `lucide-react` 0.460. `LineChart`, `BarChart3` y `MoreHorizontal` no existen en esta versión: usa `ChartLine`, `ChartColumn` y `Ellipsis`.
- **Gráficas:** Recharts 2.13. Está deprecado en favor de v3; ver pendientes.
- **Animación:** Framer Motion. `MotionConfig` usa `"user"` o `"always"` según `settings.motion` (`useMotionPref` en `App.tsx`, que también pone la clase `reduce-motion` en `<html>`). Las hojas y los personajes usan keyframes CSS de `index.css`.
- **Estado:** Zustand.
  - `src/store/store.ts` guarda los datos persistentes y sus acciones. Usa `persist` sobre IndexedDB con la clave `bitacora-v1` y **versión 3** (`DATA_VERSION`). `partialize` = `pickData`; `migrate` = `migrateData`; `merge` pasa todo por `repairData` y, si hubo daños, guarda una copia de rescate y deja un aviso.
  - `src/store/schema.ts` es la fuente de verdad del formato: valores por defecto, validadores por colección (`validateData`), reparación sin inventar datos (`repairData`), migraciones (`migrations[n]` lleva de n a n+1), lectura estricta de respaldos (`parseBackup`, todo o nada) y combinación (`mergeBackup`).
  - `src/lib/storage.ts` es el adaptador de almacenamiento: **no escribe nada hasta que la lectura inicial terminó bien** (si falla, `storageStatus()` queda en `failed` y la app muestra la pantalla de recuperación), guarda copias de rescate (`bitacora-rescate-<fecha>`), la copia previa a importar (`bitacora-antes-de-importar`) y la copia previa a cada migración (`bitacora-antes-de-v<versión>`, una sola vez), y pide almacenamiento persistente.
  - `src/features/shared/Recovery.tsx`: `RootBoundary` (protección global en `main.tsx`), `RecoveryScreen` (no depende del store), avisos de reparación y de respaldo semanal, estado del almacenamiento y copias de rescate en Perfil. `src/lib/backup.ts`: exportar respaldo y deshacer importación.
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
  App.tsx                 shell, tema, primer uso (deja la app de fondo inerte), ErrorBoundary por ruta, hojas globales, pide almacenamiento persistente
  main.tsx                arranque, RootBoundary y registro del service worker
  index.css               capas base y componentes, animaciones (importa design/tokens.css)
  design/
    tokens.css            ÚNICA fuente de colores, tipografía y movimiento de ambos temas
    LogoMark.tsx          logo (mismo dibujo que los íconos de la PWA)
  mascots/
    draw.ts               dibujo SVG de Bro y Bun por partes (pose, ojos, boca, brazos, accesorios)
    states.ts             10 estados oficiales, frases y elección estable por semilla
    Mascot.tsx            MascotArt, Mascot (con frase), useMascotWho (respeta el ajuste)
    onboarding.ts         frases de Bro & Bun por paso del primer uso (Fase 2B)
  components/
    AppShell.tsx          navegación (sidebar/bottom nav), useRoute, PageTitle, Logo
    ui.tsx                Button, Card, Sheet, Segmented, Switch, Field/Input/NumberInput/Select, Ring, Bar, Badge, Toaster, EmptyState, Stat
  data/
    nutrients.ts          catálogo de nutrientes, referencias por defecto, add/scale de nutrientes
    foods.ts              base de ~90 alimentos por 100 g (crudo/cocido por separado)
    recipes.ts            ~38 platillos mexicanos calculados por receta; exporta CATALOG = base + recetas
  store/
    types.ts              tipos persistentes (ver sección 6)
    schema.ts             versión de datos, validación, reparación, migraciones, respaldos
    store.ts              Zustand + persistencia + acciones
    calc.ts               cálculos puros y selectores
    energy.ts             motor de estimación (BMR, gasto, objetivos, completitud del perfil, semana tipo); fuentes en docs/fase-2b.md
    demo.ts               generador determinista de datos demo
  lib/
    utils.ts              cn, uid, fechas (date-fns, es), fmt/fmtFixed/money (es-MX), parseDecimal, CSV, descarga
    storage.ts            adaptador IndexedDB seguro, copias de rescate, almacenamiento persistente
    backup.ts             exportar respaldo, deshacer importación
    ui-store.ts           estado de interfaz
    units.ts, useUnits.ts kg/lb y cm/pies-pulgadas (solo para mostrar y capturar; se guarda en kg y cm)
    search.ts, off.ts, ics.ts
  features/
    overview/Overview.tsx
    nutrition/Nutrition.tsx, FoodSheet.tsx (buscar, porción, alimento propio, receta, código de barras)
    supplements/Supplements.tsx, SupplementForm.tsx
    planner/Planner.tsx
    analytics/Analytics.tsx
    onboarding/Onboarding.tsx   primer uso de 12 pasos (Fase 2B)
    profile/Profile.tsx, ProfileCards.tsx (encabezado, editar perfil, estimación, peso, preferencias, unidades), fields.tsx (controles compartidos con el primer uso)
    shared/QuickSheets.tsx (DateStrip, agua, peso, checklist de suplementos), charts.tsx (ChartCard, tooltip, ejes), Recovery.tsx
tests/                    pruebas unitarias (Vitest 4, que usa su propio Vite 8 solo para pruebas, + fake-indexeddb)
scripts/e2e/              pruebas Playwright en Python
scripts/brand/icons.py    genera public/icon-*.png desde el logo
.github/workflows/        despliegue a GitHub Pages
```

## 4. Sistema de diseño e identidad visual

- **Nombre:** Bitácora. **Logo:** `LogoMark` (`src/design/LogoMark.tsx`): una «b» redondeada sobre un cuadro de esquinas suaves con un punto cálido. Usa los tokens, así que cambia con el tema. Los íconos de `public/` se generan con `scripts/brand/icons.py` (tema claro).
- **Temas:** claro «Electric Blue» y oscuro «Solar Energy» (clase `dark` en `<html>`). **Por defecto «Sistema»** (sigue al teléfono). El tema se guarda en `settings.theme` y en `localStorage["bitacora.theme"]`; un script en `index.html` lo aplica antes del primer pintado para evitar el parpadeo.
- **Tokens** (`src/design/tokens.css`), como canales RGB. Los componentes usan solo nombres semánticos:

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | #F5F7FC | #17181C | fondo |
| `surface` | #FFFFFF | #26282F | tarjetas |
| `raised` / `line` | #EEF2FA / #DDE3EF | #30333C / #3A3D47 | controles, chips / bordes, pistas |
| `ink` / `muted` / `faint` | #17233C / #55627A / #5F6B84 | #FFFFFF / #B4B7C2 / #A0A3AE | texto (≥4.5:1) |
| `primary` / `on-primary` | #3563E9 / blanco | #D8FA54 / #17181C | acciones primarias, cumplimiento |
| `primary-soft` / `primary-ink` | #E4ECFD / #2448B8 | #2F3520 / #D8FA54 | fondo teñido / texto de marca sobre fondos teñidos |
| `secondary`, `warm`, `accent` | #83B4FF, #FFB547, #8B6CF0 | #8B9AFF, #FF914D, #8B9AFF | **solo relleno** (no alcanzan 4.5:1 como texto) |
| `warm-ink` | #9A5B00 | #FF914D | texto cálido |
| `hero` / `hero-ink` | #3563E9 / blanco | #D8FA54 / #17181C | bloque héroe del Resumen |
| `protein` / `fat` / `carbs` / `fiber` | #E5484D / #7C5CE8 / #C27A0E / #0E9384 | #FF914D / #8B9AFF / #FFD166 / #4FD1C5 | macros (puntos, barras, gráficas) |
| `water` / `micro` | #1A70B0 / #C026D3 | #6FB3FF / #F28BD8 | agua, micronutrientes |
| `warn` / `danger` / `success` | #9A5B00 / #C42B2B / #0F7A3B | #FFB547 / #FF8A8A / #B8F56E | estados |

- **Avisos y alertas:** fondo teñido (`bg-warm/15`, `bg-danger/10`) con **texto `ink`** y el icono en color. No pongas texto `warn`/`danger` sobre su propio tinte: no alcanza el contraste.
- **Contraste:** todos los textos cumplen WCAG AA (axe-core, 48 vistas en 2A). Las pastillas y botones de borrar usan fondo `/10` (no `/15`) para no bajar el contraste. Los colores de macros **no** se usan como color de texto pequeño (no alcanzan 4.5:1 en claro): en texto, la etiqueta P/G/C lleva el significado y el color va en un punto o barra.
- **Paleta de macros validada para daltonismo** (Fase 2A) en ambos temas con simulación protan, deutan y tritan: separación mínima 19.5 ΔE en claro y 13.5 ΔE en oscuro, **con el orden P, G, C, Fibra**. En claro, proteína, carbohidratos y fibra quedan entre 3.4 y 3.9:1 con el blanco: solo para gráficas y puntos, nunca como texto. Si cambias o agregas series, vuelve a validar.
- `warn` y `danger` se reservan para estados y siempre van con icono y texto. No se usa rojo para "te pasaste de calorías": la app no castiga ni culpa al usuario.
- **Tipografía:** Bricolage Grotesque Variable para `h1`, `h2`, títulos de tarjeta y de hoja y números grandes (clase `display` o `font-display`), y Geist Variable para el texto, con números tabulares. Ambas de `@fontsource-variable/*`, empaquetadas para funcionar sin conexión. Títulos de página de 30 a 36 px, texto de 14 a 15 px, etiquetas de 12 a 13 px.
- **Forma:** tarjetas `rounded-3xl` (28 px) con borde de 1 px y **sin sombra**; la sombra `shadow-float` se reserva para el botón + y las hojas. Botones `rounded-2xl` con `active:scale-[.97]`. Iconos Lucide con trazo 1.75 (regla en `index.css`). Todo lo tocable mide al menos 44 × 44 px (botones `sm` e `icon`, `Segmented`, área del `Switch`, chips con `button.chip`, tira de fechas, enlaces de avisos). Las tarjetas llevan `min-w-0` y las rejillas `grid-cols-1` para que las tablas se desplacen dentro de su tarjeta y nunca ensanchen la página.
- **Gráficas:** rejilla horizontal tenue, ejes sin líneas, barras con extremos redondeados de 4 px, líneas de 2 px, tooltips propios (`ChartTooltip`), leyenda cuando hay dos series o más y botón «ver tabla» en cada `ChartCard`. Nunca dos ejes Y. Los días sin registro no se dibujan como cero.
- **Bro & Bun** (`src/mascots/`): SVG generado en código con paleta propia fija (es ilustración, no cambia con el tema). 10 estados en `POSES`, frases en `LINES`. Usa siempre `MascotArt`/`Mascot`/`useMascotWho`: respetan `settings.mascots` ("ninguno" no dibuja nada) y van con `aria-hidden` y `pointer-events: none`. **Reglas de las frases:** sin culpa, sin hablar de peso, calorías, dietas, ejercicio excesivo ni suplementos, sin calificar alimentos; reaccionan a registrar, a la constancia y al descanso (prueba en `tests/design.test.ts`).
- **Microinteracciones:** transición entre pantallas, entrada y «respiración» de los personajes, anillos y barras animados, brillo al completar un anillo (`Ring`), `pop` al marcar una toma, `layoutId` en `Segmented` y toasts.
- **Tono del texto:** español de México en segunda persona, directo y sin culpa. Nada de emojis como iconos.

## 5. Funcionalidades implementadas

- **Resumen:** saludo, racha de días registrando, interruptor entreno/descanso por día, navegación entre días, anillo de calorías restantes, barras de macros contra objetivo, azúcares, sodio contra límite y número de comidas, % de calorías estimadas, mosaicos (agua con +250 ml, suplementos con progreso y siguiente toma, peso con delta de 7 días y mini tendencia, objetivos del día), acciones rápidas en móvil, gráfica de 7 días con línea de objetivo y días faltantes en gris, comidas del día. Aviso para definir objetivos si no hay.
- **Nutrición:** tira semanal de fechas, total del día, 7 comidas (antes y después de entrenar solo en días de entreno o si tienen registros), alta, edición y borrado, alimentos planificados (borde punteado y botón para marcarlos como consumidos), menú por comida (copiar de ayer, duplicar en otro día, guardar como plantilla, marcar planificados) y detalle de micronutrientes y omega-3 (comida contra suplemento).
- **Hoja de alimentos (`FoodSheet`):** elegir comida; buscar en la base, recetas y alimentos propios; pestañas de recientes, favoritos, mis alimentos y platillos; Open Food Facts; código de barras; editor de porción (porciones o gramos/ml, ± de 0.5, vista previa de nutrientes, ingredientes de la receta, hora, comida, interruptor de planificado); formulario de alimento propio (por porción o por 100, validación y aviso si las kcal no cuadran con los macros); constructor de recetas (ingredientes, porciones, totales por porción).
- **Suplementos:** alertas de reposición y caducidad, checklist de tomas, tabla de ingredientes activos del día (suplementos + comida + total, más los ingredientes propios como la creatina), costos mensual y diario, y tarjetas por suplemento (ingredientes, % de omega-3 real contra aceite total, dosis, costos, inventario con días restantes, caducidad, últimos 14 días). Menú para editar, registrar compra, ver historial (y deshacer tomas), pausar o reanudar y eliminar. El formulario tiene plantillas de Omega-3, creatina, whey, magnesio, vitamina D y multivitamínico, con valores de ejemplo editables.
- **Planificador:** semana con tarjetas por día (plan, real, tipo de día), detalle del día por comida (agregar planificado, marcar como consumido, quitar), aplicar plantilla, plan contra real, plantillas (usar, borrar) y lista de compras semanal con recetas desglosadas en ingredientes, casillas y botón de copiar.
- **Análisis:** periodos de 7, 14, 30 y 90 días o personalizado; KPIs; calorías y proteína con promedio móvil de 7, 14, 30 o 90 días y objetivo escalonado; distribución de macros (semanal si el periodo pasa de 45 días); micronutrientes como % de la referencia; tabla de objetivos contra resultados; peso con tendencia y meta; adherencia por suplemento; gasto mensual de 6 meses; calendario de consistencia de 26 semanas; comparativas de semana y mes. Cada gráfica tiene vista de tabla.
- **Primer uso (2B):** 12 pasos con progreso, atrás y «Omitir»; estimación editable o objetivos del nutriólogo; «Lo decido después» no inventa objetivos; menores de 18 sin objetivos automáticos.
- **Perfil:** encabezado con tus datos y «Completa tu perfil» (2B), editar perfil, origen de los objetivos y «Recalcular estimación» (2B), peso y evolución (2B), preferencias alimentarias y unidades (2B), objetivos por tipo de día (con «copiar de entreno» y revisión de kcal contra macros), semana tipo, tema, referencias de micronutrientes (restaurables), recordatorios `.ics`, CSV (diario, suplementos, peso, agua), respaldo e importación JSON, datos demo (cargar o eliminar), borrar todo (escribiendo «BORRAR») y textos de privacidad y fuentes.
- **Datos seguros (Fase 1):** validación estricta e importación atómica con «Deshacer», reparación automática con copia de rescate, pantalla de recuperación global, aviso de respaldo semanal (más evento en el `.ics`), almacenamiento persistente, campos numéricos con decimales (`NumberInput`, punto o coma), pausas de suplementos con fecha, edición de registros que conserva sus valores originales y promedios sin el día en curso (interruptor en Análisis).
- **Global:** registro rápido (FAB en móvil y panel en escritorio), hojas de agua, peso y suplementos, toasts, ErrorBoundary por ruta, vuelta automática a «hoy» al cambiar de día, aviso de vista previa en hosts de claude, banner de datos demo.

## 6. Estructura de la base de datos

Es local: IndexedDB, base `keyval-store` de idb-keyval, una sola clave `bitacora-v1` con el JSON de Zustand persist (`{ state, version: 3 }`). Claves auxiliares: `bitacora-rescate-<fecha ISO>` (copias intactas antes de reparar o restaurar), `bitacora-antes-de-importar` (para «Deshacer») y `bitacora-antes-de-v3` (copia intacta previa a la migración de la Fase 2B). Los tipos están en `src/store/types.ts`.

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
│    price? (MXN), servingsPerContainer?, inventory (porciones), reorderDays, active, pauses?: { from, to? }[] (rangos [from, to) en los que estuvo pausado), notes?, demo?, createdAt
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
     goalWeight?, reminders { water, meals, mealTimes[3], supplements, backup }, onboarded,
     includeToday (promedios con el día en curso; por defecto false), lastBackupAt?, backupSnoozeUntil?,
     mascots? "ambos"|"bro"|"bun"|"ninguno" (Fase 2A; ausente = ambos), motion? "sistema"|"reducido" (Fase 2A; ausente = sistema)
     targetsHistory: { until "YYYY-MM-DD", targets }[]   (Fase 2B) objetivos anteriores, válidos hasta `until` inclusive
     profile: Profile (Fase 2B)
       birthYear?, sex? "femenino"|"masculino" (solo para fórmulas; ausente = no lo dijo), heightCm?, bodyFatPct?,
       activity? "sedentario"|"ligero"|"moderado"|"activo"|"muy_activo", trainingDays? 0–7,
       goal? GoalKey (perdida_grasa, ganar_musculo, recomposicion, mantenimiento, habitos, rendimiento, aumento_peso, personalizado),
       secondaryGoals: GoalKey[], customGoal?, diet { prefs: DietPref[], avoid? },
       units { weight "kg"|"lb", height "cm"|"ftin" },
       targetsSource? "estimado"|"personalizado"|"nutriologo", estimate? { at, method, bmr, tdee, targets },
       setupAt? (ISO o "migrado"), hidePrompt?
```

**Catálogo (no persistido, en código):** `Food { id, name, brand?, category, state "crudo"|"cocido"|"listo"|"platillo", unit, per100: Nutrients, servings: {label, g}[], aliases?, quality, source "base"|"receta"|"propio"|"off", ingredients? }`. Los ids de la base son *kebab-case* (`pechuga-cocida`), las recetas llevan el prefijo `r-` (`r-enmoladas`), los alimentos propios `u-` y los de Open Food Facts `off-<código>`. Dentro de una receta, un ingrediente puede apuntar a otra receta por su id **sin** prefijo (por ejemplo `pechuga-empanizada`). Al resolverlo, busca también `"r-" + id`.

**Nutrientes** (`src/data/nutrients.ts`): `kcal, protein, carbs, fat, fiber, sugar` (g), `sodium, calcium, iron, potassium, magnesium, vitC` (mg), `vitD, vitB12` (µg), `epa, dha, dpa` (mg). Un nutriente sin dato queda como `undefined`, nunca como 0.

**Reglas de negocio que deben conservarse:**

1. Los registros guardan un **snapshot** del alimento: si cambia la base, el historial no cambia.
2. Los planificados (`planned: true`) no cuentan en los totales reales (`dayTotals(…, "real")`).
3. Los suplementos suman nutrientes a los totales del día (`suppNutrients`). Conversiones: g, mg y µg entre sí; UI a µg solo para vitamina D (× 0.025). Los ingredientes `custom` (como la creatina) no son nutrientes y se muestran aparte.
4. Registrar una toma descuenta inventario y borrarla lo devuelve. Una compra suma inventario, excepto la compra inicial al crear el suplemento (`addPurchase(p, false)`).
5. **Los días sin registro no son cero:** promedios y promedios móviles usan solo días con registro (`rolling`, `avg`, `averageNutrients`). **El día en curso no entra en promedios** salvo `settings.includeToday` (`historyEnd`, `forAverage`); la barra de hoy sí se dibuja.
6. Cumplimiento de objetivos (`goalsForDay`): calorías dentro de ±10 %, proteína ≥95 %, fibra ≥90 %, agua ≥95 % y suplementos al 100 %. Sin objetivo o sin datos, el resultado es `null` y no cuenta.
7. **Objetivos estimados (Fase 2B):** la app puede *estimar* objetivos con `store/energy.ts`, pero siempre se muestran como estimación (origen `estimado`, rango de ±10 %, redondeo a 50 kcal y 5 g), se pueden editar y conviven con los objetivos del nutriólogo (`nutriologo`) o propios (`personalizado`). Editar a mano un objetivo estimado lo vuelve `personalizado`. **Nunca** se estiman objetivos para menores de 18 años, sin edad, estatura o peso, por debajo del BMR, ni con déficit si el IMC es menor de 18.5. No se calculan dosis de suplementos. Las referencias de micronutrientes son IDR de NASEM para un hombre de 19 a 30 años y se pueden editar.
8. Los datos demo llevan `demo: true` (y `settings.targetsDemo`); `clearDemo` los elimina sin tocar los datos reales. Si registraste tomas reales en un suplemento demo, ese suplemento se conserva (sin marca demo) para no dejar tomas huérfanas.
9. **Pausar un suplemento no borra su historial:** usa `setSupplementActive`, que guarda el rango en `pauses`. `scheduledOn` excluye solo las fechas dentro de una pausa.
10. **Editar un registro conserva sus valores originales** (snapshot, `snapshotFood`). Solo cambian si se pulsa «Usar los valores actuales de la base».
11. **Nunca se borran datos reales para «arreglar» algo:** importar es todo o nada (`parseBackup` + `importData`), y reparar guarda antes una copia de rescate. No se inventan datos para ocultar errores.
12. **Números escritos por la persona:** siempre con `parseDecimal` o `NumberInput` (punto o coma decimal). No uses `parseFloat`/`parseInt` en entradas.
13. **Los cambios de objetivos no son retroactivos:** `updateSettings` y `setTargets` pasan por `withTargetsHistory`, que guarda los objetivos anteriores en `targetsHistory` (válidos hasta ayer). `targetsFor(st, fecha)` los consulta; no leas `settings.targets` directamente para un día pasado.
14. **Unidades:** todo se guarda en kg y cm. kg/lb y cm/pies-pulgadas solo cambian cómo se muestra y captura (`lib/units.ts`, `useUnits`).

## 7. Funcionalidades pendientes

En orden sugerido:

1. **Verificar el despliegue en GitHub Pages** (ver sección 9) y probar la app instalada en un teléfono real, incluido Open Food Facts.
2. **Administrar alimentos propios y recetas:** hoy se crean, pero no hay pantalla para editarlos o borrarlos. La acción `deleteCustomFood` existe y le falta interfaz.
3. **Editar plantillas** (hoy solo se crean y se borran) y guardar plantillas de un día completo desde el Planificador.
5. **Importar CSV** (hoy solo se importa el respaldo JSON) y, opcionalmente, los respaldos de la app anterior «Mis comidas» (`mc.*`).
6. **Sincronización opcional en la nube** (Supabase u otra) con cuenta. Debe ser opcional y respetar la privacidad; hoy todo es local.
7. **Notificaciones push reales** (requieren servidor y VAPID). Hoy se usa el `.ics`.
8. **Separar el bundle en chunks** (~1 MB, ~300 KB gzip): carga diferida de Análisis y Recharts con `React.lazy`.
9. **Migrar a Recharts 3** y revisar los cambios de API en tooltips y `Cell`.
10. **ESLint y Prettier**; ampliar pruebas unitarias a `search.ts`, `ics.ts` y `off.ts`.
11. **Ampliar micronutrientes en la base** (muchos alimentos no traen vitamina D, B12, etc.) y agregar más platillos y productos mexicanos.
12. **Mejoras de UX:** arrastrar y soltar en el Planificador, guardar las casillas de la lista de compras, proyección de peso, tendencia por composición corporal y edición de registros de agua desde el Resumen.
13. **Accesibilidad de las gráficas con teclado** (hoy los tooltips son de mouse o toque; la tabla funciona como alternativa).
14. **Fase 2 en curso:** 2A lista y en `main`; 2B (perfil y primer uso) lista en `phase-2b-user-profile`, pendiente de aprobación. Siguen 2C (Inicio adaptable y navegación nueva), 2D (Mi despensa), 2E (hábitos y progreso), 2F (suplementos y análisis, resumen semanal) y 2G (lectura de etiquetas).
15. **Dependencias con cambio mayor:** Vite 5 → 6+ (avisos de esbuild/vite solo del servidor de desarrollo) y `vite-plugin-pwa`/`workbox-build` (serialize-javascript). Solo afectan la compilación, no la app publicada.
16. **CSV:** proteger celdas que empiezan con `=`, `+`, `-` o `@` (inyección de fórmulas en Excel).
17. `dateRange` se corta en 800 días; (el meta `claude:search` ya se quitó en 2A).

## 8. Errores y limitaciones conocidos

- **Al abrir con JSON ilegible** en el almacenamiento, la app arranca vacía y guarda el original en una copia de rescate (con aviso). Al primer cambio, la clave principal se sobrescribe; el original sigue en la copia de rescate.
- **Almacenamiento persistente:** Chrome suele concederlo solo con la app instalada o con uso frecuente; Firefox pregunta; algunos navegadores (por ejemplo, el de Huawei) pueden no informar el estado.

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

1. `npm ci`, luego `npm run dev`. Antes de cada commit: `npm test`, `npm run build` (incluye la revisión de tipos) y `python scripts/e2e/flow.py`.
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
5. **Si cambias la forma de los datos persistidos:** sube `DATA_VERSION` en `schema.ts`, agrega `migrations[versión anterior]`, actualiza los validadores (`VALIDATORS`, `SETTINGS_FIELDS`) y `defaultSettings`, y agrega una prueba en `tests/schema.test.ts`. Las migraciones deben tolerar datos incompletos. Nunca borres campos que los respaldos existentes ya traen.
6. **Git:** trabaja en ramas desde `main` y fusiona a `main` para desplegar (el flujo de Pages corre en cada push a `main`).

### Estado del repositorio

- Ramas: **`main`** (Fase 1 y Fase 2A, publicadas el 10 de diciembre de 2026), `phase-1-stability` y `phase-2-product-experience` (ya fusionadas) y `phase-2b-user-profile` (Fase 2B, sin fusionar).
- Remoto: `origin` → **https://github.com/EmnreKan/bitacora** (público).
- Despliegue: `.github/workflows/deploy.yml` publica en GitHub Pages en cada push a `main` (requiere **Settings → Pages → Source: GitHub Actions**). URL esperada: `https://emnrekan.github.io/bitacora/`.
