# Fase 1: estabilización y confiabilidad

Rama: `phase-1-stability`, fusionada con `main` el 10 de diciembre de 2026. Fecha: 10 de diciembre de 2026.

## Qué cambió, punto por punto

| # | Pedido | Qué se hizo | Dónde |
|---|---|---|---|
| 1 | Validación estricta de respaldos | Cada colección y cada ajuste se valida (tipos, rangos, fechas `AAAA-MM-DD`, horas, ids repetidos). Los errores se listan en español. | `store/schema.ts` |
| 2 | Importación segura y atómica | Si hay un solo error, no se importa nada. Antes de importar se guarda una copia y aparece «Deshacer». No se duplican ids ni pesos del mismo día. | `schema.ts` (`parseBackup`, `mergeBackup`), `store.ts` (`importData`), `lib/backup.ts` |
| 3 | Protección global contra errores | `RootBoundary` envuelve toda la app. Si algo falla al dibujarse, aparece la pantalla de recuperación en lugar de una pantalla en blanco. | `features/shared/Recovery.tsx`, `main.tsx` |
| 4 | Recuperación de datos dañados | Al abrir: se conserva lo válido, se aparta lo dañado y se guarda una copia de rescate intacta, con aviso. La pantalla de recuperación permite descargar una copia de emergencia, reparar o restaurar. No se escribe nada hasta leer bien. | `lib/storage.ts`, `Recovery.tsx` |
| 5 | Decimales en campos numéricos | `NumberInput` y `parseDecimal` (punto o coma). Ya no se convierte 2.4 en 24 ni 2200.5 en 22005. | `components/ui.tsx`, `lib/utils.ts`, todos los formularios |
| 6 | Peso meta | Se puede escribir (30–300 kg). Si el texto es inválido, avisa y no borra el valor guardado. | `features/profile/Profile.tsx` |
| 7 | Almacenamiento persistente | Se pide cuando hay datos reales o la app está instalada. Perfil muestra el estado y un botón «Proteger». | `lib/storage.ts`, `App.tsx` |
| 8 | Versiones y migraciones | Datos v2. `migrations[1]` agrega ajustes nuevos y convierte suplementos pausados. Versiones futuras se rechazan sin sobrescribir. | `store/schema.ts` |
| 9 | Recordatorio semanal de respaldo | Aviso en la app a los 7 días con datos reales (se puede posponer una semana), más evento semanal en el `.ics`. | `calc.ts` (`backupDue`), `Recovery.tsx`, `lib/ics.ts` |
| 10 | Registros huérfanos al borrar demo | Si registraste una toma real en un suplemento demo, el suplemento se conserva como propio. | `store.ts` (`clearDemo`) |
| 11 | Desbordes en móvil | Tarjetas con `min-w-0` y rejillas de una columna: las tablas se desplazan dentro de su tarjeta. Sin desborde a 360 y 390 px. | `ui.tsx`, pantallas |
| 12 | Contraste y accesibilidad | Tokens ajustados a WCAG AA; sin botones anidados; tablas desplazables enfocables con teclado. axe-core sin fallos en las 6 pantallas (claro y oscuro, 360 y 1440 px). | `index.css`, `Overview.tsx`, `Analytics.tsx` |
| 13 | Áreas táctiles de 44 px | Botones, segmentados, interruptores, chips, tira de fechas, días de la semana y enlaces de avisos. | `ui.tsx`, `index.css`, `QuickSheets.tsx` |
| 14 | Promedios sin el día en curso | Por defecto se excluye hoy; interruptor «Incluir hoy en los promedios» en Análisis. | `calc.ts` (`historyEnd`, `forAverage`) |
| 15 | Historial de suplementos pausados | Las pausas guardan su rango de fechas; antes de pausar, el historial y la adherencia se conservan. | `types.ts`, `calc.ts` (`pausedOn`), `store.ts` |
| 16 | Valores originales al editar | Editar un registro usa sus valores guardados. Si la base cambió, se ofrece «Usar los valores actuales de la base». | `FoodSheet.tsx`, `calc.ts` (`snapshotFood`) |
| 17 | E2E con verificaciones | `flow.py` revisa 43 resultados leyendo IndexedDB y sale con código 1 si algo falla. | `scripts/e2e/flow.py` |
| 18 | Pruebas unitarias | 49 pruebas con Vitest 4.1.12 (las versiones ≤4.1.10 tienen avisos críticos). | `tests/` |
| 19 | Dependencias | `npm audit fix` dentro de semver: postcss 8.5.34 y vite 5.4.21. Lo que queda exige versiones mayores (ver abajo). | `package-lock.json` |
| 20 | Datos nutrimentales | Arroz, pasta, frijol y papa con y sin sal; sardina en tomate, camarón y carne molida 80/20 corregidos. Fuente: USDA FoodData Central (SR Legacy). Los registros anteriores no cambian (snapshot). | `data/foods.ts`, `data/recipes.ts` |

## Resultados de las pruebas

- `npx tsc --noEmit`: sin errores.
- `npm run build`: compila (JS 1.04 MB, 309 kB gzip; precache de 14 archivos).
- `npm test`: 5 archivos, 49 pruebas, 49 correctas.
- `python scripts/e2e/flow.py`: 43 verificaciones, 43 correctas, sin errores de consola.
- Revisión visual con axe-core y medición de tamaños (360 y 1440 px, claro y oscuro, vacío y demo): sin desbordes, sin fallos de axe y sin elementos tocables menores de 44 px.

## Pendientes y riesgos conocidos

- **npm audit:** quedan 8 avisos (2 altos), todos de herramientas de compilación, no de la app publicada. `vite`/`esbuild` solo afectan al servidor de desarrollo y se corrigen con Vite 6 o superior (cambio mayor). `serialize-javascript` viene de `workbox-build` dentro de `vite-plugin-pwa` y procesa solo nuestro propio código. Conviene hacerlo en una fase propia con pruebas del service worker.
- **Bundle de ~1 MB** en un solo archivo (carga diferida de Análisis y Recharts pendiente).
- **CSV:** falta proteger celdas que empiezan con `=`, `+`, `-` o `@`.
- **Almacenamiento persistente:** depende del navegador. En el navegador de Huawei no se pudo probar.
- **Colores de macros como texto pequeño** en tema claro no alcanzan 4.5:1; en la Fase 1 se quitaron de los textos pequeños. Revisarlos en la fase visual.
- `dateRange` se corta en 800 días; el meta `claude:search` sigue en `index.html`.
