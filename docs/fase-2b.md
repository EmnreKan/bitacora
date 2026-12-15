# Fase 2B — Perfil personalizado y primer uso interactivo

Rama: `phase-2b-user-profile` (sale de `main` en `472412e`). No está fusionada con `main`.

## 1. Qué cambia

- **Primer uso nuevo** (`src/features/onboarding/Onboarding.tsx`). Son 12 pantallas cortas a pantalla completa, cada una con barra de progreso, botón para regresar y «Omitir» en lo que no es indispensable.
  - Pide: nombre, edad, sexo para las fórmulas (explica para qué sirve y permite no decirlo), estatura, peso, objetivo (principal y secundarios), peso meta opcional, actividad, días de entrenamiento y preferencias alimentarias.
  - Al final muestra una estimación editable o deja capturar los objetivos del nutriólogo.
  - Bro & Bun acompañan con frases propias de cada paso (`src/mascots/onboarding.ts`).
  - Se puede cerrar a la mitad: lo capturado se guarda y el primer uso vuelve a aparecer.
  - «Lo decido después» entra a la app sin inventar objetivos. Las opciones de datos de demostración y de empezar en blanco se mantienen.
- **Perfil ampliado** (`src/features/profile/ProfileCards.tsx`):
  - **Encabezado:** nombre, objetivo, edad, estatura, peso actual, actividad y entrenamiento.
  - **«Completa tu perfil»:** muestra lo que falta y se puede ocultar.
  - **«Editar perfil»:** hoja con pestañas Datos, Objetivo y Actividad.
  - **Objetivos diarios:** indican su origen (*Estimados por Bitácora*, *Personalizados por ti* o *De tu nutriólogo*). «Recalcular estimación» compara la estimación con los objetivos actuales antes de aplicar nada.
  - **Peso y evolución:** últimos 90 días, con meta.
  - **Preferencias alimentarias** y **Unidades** (kg o lb; cm o pies y pulgadas).
  - Siguen igual: apariencia, Bro & Bun, referencias de micronutrientes, recordatorios, datos locales, respaldos y privacidad.
- **Unidades:** la unidad de peso elegida se usa en el Resumen, en Análisis, en la hoja de peso y en Perfil. Todo se sigue guardando en kg y cm.
- **Historial de objetivos** (`settings.targetsHistory`): cambiar los objetivos vale **desde hoy**. Los días anteriores conservan los objetivos que tenían, así que su cumplimiento no cambia.

## 2. Motor de estimación (`src/store/energy.ts`)

Funciones puras con pruebas en `tests/profile.test.ts` y `tests/onboarding.test.ts`.

| Paso | Fórmula | Fuente |
|---|---|---|
| Metabolismo basal (BMR) | Mifflin-St Jeor: 10·kg + 6.25·cm − 5·edad + 5 (hombre) o − 161 (mujer). **Sin sexo:** promedio de ambas (−78), con nota de que puede variar ±85 kcal | Mifflin MD, St Jeor ST, et al. *Am J Clin Nutr* 1990;51:241-7 |
| BMR con % de grasa | Katch-McArdle: 370 + 21.6 × masa libre de grasa (kg) | McArdle, Katch & Katch, *Exercise Physiology* |
| Gasto diario (TDEE) | BMR × factor: sedentario 1.2, ligero 1.375, moderado 1.55, activo 1.725, muy activo 1.9 | Factores de uso común derivados de FAO/WHO/UNU (2004), *Human energy requirements* |
| Ajuste por objetivo | Pérdida de grasa −15 % (máx. −500 kcal); ganancia muscular +10 % (máx. +350); aumento de peso +10 % (máx. +500). Recomposición, mantenimiento, hábitos, rendimiento y personalizado: 0 | Déficits y superávits moderados; ver supuestos |
| Pisos de seguridad | Nunca por debajo del BMR estimado. Con IMC < 18.5 no se aplica déficit. Menores de 18: no se generan objetivos | Decisión de seguridad del producto |
| Proteína | g/kg según objetivo: recomposición 2.0; pérdida de grasa y ganancia muscular 1.8; rendimiento y aumento de peso 1.6; mantenimiento y personalizado 1.4; hábitos 1.2. Con IMC > 30 se calcula sobre el peso equivalente a IMC 27.5 | Jäger R, et al. ISSN position stand, *JISSN* 2017;14:20; Morton RW, et al. *Br J Sports Med* 2018;52:376-84 |
| Grasa | El mayor entre 0.6 g/kg y 27 % de la energía | IOM (2005), AMDR 20–35 % |
| Carbohidratos | Lo que resta de la energía. Si quedan menos de 100 g, aparece una nota para revisarlos | IOM (2005), AMDR 45–65 % |
| Fibra | El mayor entre 25 g y 14 g por cada 1000 kcal | IOM (2005); Dietary Guidelines for Americans 2020-2025 |
| Agua (orientativa) | 35 ml/kg, entre 1.5 y 4 L | Referencia clínica común. EFSA (2010): ingesta adecuada de 2.0 L en mujeres y 2.5 L en hombres, de todas las fuentes |

**Redondeo sin falsa precisión.** Las calorías se redondean a 50 kcal y los macros a 5 g. También se muestra un **rango razonable de ±10 %**.

**Cuándo no se estima.** Si faltan edad, estatura o peso, aparece un mensaje con lo que falta. Si la persona es menor de 18 años, se le pide capturar los objetivos de su nutriólogo o pediatra. En ningún caso se inventan objetivos.

### Supuestos

- Sin nivel de actividad se supone «ligero», con nota.
- Los días de entreno y de descanso reciben los mismos objetivos. La persona puede afinarlos en Perfil, y «Copiar de entreno» sigue disponible.
- **La recomposición no es pérdida de peso.** No tiene déficit, usa más proteína (2.0 g/kg) y no necesita peso meta.

### Límites (también los ve la persona en «¿Cómo lo calculamos?»)

- Las ecuaciones de Mifflin-St Jeor predicen el gasto en reposo con un error de ±10 % en la mayoría de los adultos, y fallan más en personas muy musculosas, mayores de 80 o con obesidad severa.
- No sustituye la indicación de un profesional. No se usa para diagnósticos, embarazo, lactancia ni enfermedades: en esos casos hay que capturar los objetivos del nutriólogo.
- La estimación usa el último peso registrado. Si el peso cambia, los objetivos **no** se recalculan solos: la persona decide cuándo recalcular.

## 3. Datos y migración

- `DATA_VERSION` pasa de 2 a 3. `migrations[2]`:
  - agrega `settings.profile` con valores por defecto y `settings.targetsHistory: []`;
  - si ya había objetivos reales, marca `targetsSource: "personalizado"`;
  - si ya había pasado la bienvenida, pone `setupAt: "migrado"`, así que **no se le obliga a repetir el primer uso**;
  - no toca nada más.
- **Copia previa a la migración:** antes de migrar se guarda intacta en `bitacora-antes-de-v3`, que aparece en Perfil → Copias de rescate como «Antes de actualizar a la versión 3». Solo se crea una vez.
- **Validación:** el perfil se valida campo por campo (año de nacimiento, estatura 100–250 cm, % de grasa 3–70, días 0–7 y enumeraciones). `repairData` conserva lo válido y descarta solo el campo dañado.
- **Respaldos:**
  - el perfil va dentro de `settings`, así que entra en el respaldo completo y en la importación con «Deshacer»;
  - los respaldos v1 y v2 siguen cargando y se migran al vuelo;
  - un respaldo de una versión futura se rechaza, como antes.
- Los registros nutricionales no cambian: el perfil solo agrega campos.

## 4. Pruebas

| Prueba | Qué cubre |
|---|---|
| `tests/profile.test.ts` (25) | BMR, redondeo, topes y pisos, recomposición sin déficit, IMC alto y bajo, menores, datos faltantes, fibra y agua, semana tipo, validación y reparación del perfil, migración v2→v3, respaldos v1/v2/v3, historial de objetivos, unidades y decimales, migración real en IndexedDB con copia previa, persistencia |
| `tests/onboarding.test.ts` (8) | Frases cortas, sin culpa ni juicios sobre el cuerpo, sin emojis, contraste Bro/Bun y textos del motor |
| `scripts/e2e/profile.py` (35) | Primer uso incompleto y completo, menor de edad, recomposición sin peso meta, decimales, lb, edición, persistencia, exportar e importar, migración de un usuario v2, historial, sin conexión |
| Accesibilidad (axe-core, WCAG 2.1 AA y buenas prácticas) | Las 80 vistas de la fase (cada paso del primer uso, Perfil, «Editar perfil», «Recalcular estimación» y la hoja de peso), en ambos temas, a 360 y 1440 px: sin observaciones, todo lo tocable de 44 px o más y sin desbordes. Las únicas observaciones son de buenas prácticas en módulos que la fase no tocó: orden de títulos (Resumen, Nutrición, Suplementos, Planificador, Análisis), encabezado vacío en tablas (Planificador, Análisis) y nombre visible distinto de la etiqueta en 7 botones de Nutrición |
| `scripts/e2e/flow.py` (44) | Flujo general de siempre. El peso meta se edita ahora en «Editar perfil», con las mismas verificaciones; el respaldo pasa a v3 y se verifica que incluya el perfil |

## 5. Pendiente o fuera de alcance

- Las preferencias alimentarias se guardan, pero todavía no filtran el buscador ni sugieren alimentos (2D, Mi despensa).
- Rachas, recompensas y logros quedan para 2E.
- Las unidades de energía (kcal), alimentos (g) y agua (ml) no son configurables.
- El IMC no se muestra a propósito, para no convertir el peso en calificación.
