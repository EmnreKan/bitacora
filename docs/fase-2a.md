# Fase 2A — Sistema de diseño, temas y Bro & Bun

Rama: `phase-2-product-experience`. Primera entrega de la Fase 2. No cambia el formato de los datos (sigue en versión 2) ni quita funciones.

## Qué cambió

**Sistema de diseño centralizado.** Todos los colores, tipografías, radios y tiempos de movimiento viven en `src/design/tokens.css`. Tailwind solo lee esos tokens (`tailwind.config.js`). El token `brand` se renombró a `primary` y se agregaron `on-primary`, `primary-soft`, `primary-ink`, `secondary`, `warm`, `warm-ink`, `accent`, `success`, `hero` y `hero-ink`.

**Tema claro «Electric Blue»** (fondo #F5F7FC, superficie blanca, azul #3563E9, azul claro #83B4FF y ámbar #FFB547) y **tema oscuro «Solar Energy»** (fondo #17181C, superficie #26282F, lima #D8FA54, naranja #FF914D y violeta #8B9AFF).
- El tema por defecto ahora es **«Sistema»** (sigue al teléfono). Quien ya tenía elegido oscuro o claro lo conserva.
- Color de la barra del navegador y del manifiesto actualizados.

**Contraste.** El azul claro y el ámbar no alcanzan 4.5:1 como texto: se usan como relleno. Para texto de marca sobre fondos teñidos está `primary-ink`. Sobre el lima siempre va texto oscuro. Revisado con axe-core: 48 vistas (360 y 1440 px, claro y oscuro, vacía y con demo), 0 problemas.

**Colores de macros nuevos**, validados para daltonismo (simulación protan, deutan y tritan) en el orden P, G, C, Fibra:
- claro: proteína #E5484D, grasa #7C5CE8, carbohidratos #C27A0E, fibra #0E9384 (separación mínima 19.5 ΔE);
- oscuro: #FF914D, #8B9AFF, #FFD166, #4FD1C5 (mínimo 13.5 ΔE).

**Tipografía.** Bricolage Grotesque (títulos y números grandes, clase `display` o `font-display`) y Geist (texto). Ambas se incluyen en la app y funcionan sin conexión.

**Componentes re-vestidos.** Botones más redondos con respuesta al toque, tarjetas sin sombra y con radio de 28 px, campos de 48 px, títulos de hoja y de tarjeta en Bricolage, iconos de Lucide con trazo 1.75, navegación inferior con píldora en el elemento activo, y el bloque de calorías del Resumen convertido en el «héroe» del día (azul en claro, lima en oscuro).

**Movimiento.** Transición suave entre pantallas. Nuevo ajuste en Perfil → Apariencia → Animaciones: «Como mi teléfono» o «Reducidas». Con reducidas (o con la preferencia del sistema) se apagan las animaciones, incluida la de Bro & Bun.

**Bro & Bun** (`src/mascots/`): ilustraciones SVG originales generadas en código, sin imágenes externas.
- 10 estados: bienvenida, celebración, descanso, curiosidad, sorpresa, motivación, racha, logro, registro y resumen.
- Aparecen en la bienvenida, en el héroe del Resumen (reaccionan solo a si registraste, al tipo de día y a la racha, nunca a cuánto comiste) y en Perfil.
- Ajuste en Perfil: Ambos, Bro, Bun o Ninguno. Con «Ninguno» no aparecen en ninguna pantalla.
- Son decorativos para lectores de pantalla y no reciben toques: nunca estorban el registro.
- Las frases no hablan de peso, calorías, dietas ni suplementos (hay una prueba que lo revisa).

**Marca nueva.** Logo de una «b» redondeada con un punto cálido (`src/design/LogoMark.tsx`) y nuevos íconos de la PWA generados con `scripts/brand/icons.py`.

## Datos

No hay migración. Los ajustes `mascots` y `motion` son opcionales: los datos y respaldos de antes siguen siendo válidos sin cambios (probado en `tests/design.test.ts`).

## Verificación

- Tipos estrictos y compilación: OK.
- Pruebas unitarias: 54 de 54.
- Prueba de flujo en navegador (`scripts/e2e/flow.py`): 43 de 43.
- Accesibilidad, toques de 44 px y desbordes: 48 vistas sin problemas.
- Sin conexión: con el service worker activo y la red apagada, la app abre, carga ambas fuentes y muestra a Bro & Bun.
- Capturas en ambos temas (móvil y escritorio) entregadas aparte.

## Pendiente para las siguientes entregas

- La navegación nueva (Inicio · Diario · ＋ · Despensa · Tú) llega con 2B y 2C, cuando existan esas pantallas.
- Los personajes aún no tienen accesorios ni aparecen en logros, rachas o resumen semanal: eso llega con 2E y 2F.
