# Bitácora — seguimiento nutricional

App web instalable (PWA) para registrar comidas con macros y micronutrientes, agua, peso y suplementos. Incluye planificador de menús y un módulo de análisis tipo dashboard. Está en español (es-MX), usa sistema métrico y pesos mexicanos.

**Dos temas:** claro «Electric Blue» y oscuro «Solar Energy», con cambio automático según el teléfono. **Bro & Bun**, un brócoli flojo y un pan atlético, te acompañan con frases cortas; nunca juzgan lo que comes y se pueden apagar en Perfil.

**Los datos viven en el dispositivo.** No hay cuentas ni servidores: todo se guarda en IndexedDB y se puede exportar a CSV o respaldar en JSON.

## Cuidar tus datos

- **Respaldo semanal.** Si tienes datos reales y pasan 7 días sin respaldo, la app muestra un aviso con el botón «Descargar respaldo». También puedes activar el evento semanal en el calendario (Perfil → Recordatorios). Guarda el archivo fuera del teléfono: correo, nube o computadora.
- **Importar es seguro.** El respaldo se revisa completo antes de cargarlo. Si tiene un solo dato inválido, no se carga nada y se muestra la lista de errores. Después de importar aparece «Deshacer».
- **Si algo se daña.** Al abrir, la app conserva todo lo válido, aparta lo dañado y guarda una *copia de rescate* intacta (Perfil → Copias de rescate). Si la app no puede arrancar, muestra una pantalla de recuperación para descargar una copia de emergencia, reparar o restaurar un respaldo. Nunca borra tus datos para «arreglarse».
- **Almacenamiento protegido.** La app pide al navegador que no borre sus datos por falta de espacio. En Perfil ves si lo concedió; en algunos navegadores solo se concede con la app instalada.

## Requisitos

- Node.js 20 o superior (probado con Node 22 y 26).
- npm 10 o superior.

## Ejecutar en local

```bash
npm ci            # instala dependencias exactas del package-lock.json
npm run dev       # servidor de desarrollo en http://localhost:5173
```

Abre la URL en el navegador. La primera vez aparece un recorrido corto con Bro & Bun que arma tu perfil y estima objetivos de partida (o capturas los de tu nutriólogo). Todo es opcional: también puedes cargar datos de demostración (12 semanas, marcados como demo y borrables) o empezar en blanco.

## Compilar para producción

```bash
npm run build     # verifica tipos (tsc) y genera dist/
npm run preview   # sirve dist/ en http://localhost:4173 para probar el build
```

`dist/` es un sitio estático con rutas relativas (`base: "./"`), listo para cualquier hosting estático. El service worker (modo offline) solo se registra en HTTPS.

## Publicar en GitHub Pages

**Opción A, automática (recomendada):**

1. Sube el repositorio a GitHub en la rama `main`.
2. En **Settings → Pages → Build and deployment**, elige **GitHub Actions**.
3. El flujo `.github/workflows/deploy.yml` compila y publica en cada push a `main`. La app queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/` (para este repositorio: `https://emnrekan.github.io/bitacora/`).

**Opción B, manual:** sube el contenido de `dist/` a un repositorio y en **Settings → Pages** elige la rama y la carpeta raíz.

## Instalar en el teléfono

Abre la URL publicada en el navegador del teléfono y elige **«Agregar a pantalla de inicio»** o **«Instalar app»**. Después funciona sin internet, excepto la búsqueda de productos de marca, que consulta Open Food Facts.

## Pruebas

**Unitarias** (Vitest, en `tests/`): cálculos, conversiones, decimales, catálogo, validación, migraciones, reparación, respaldos, persistencia sobre IndexedDB simulada, ajustes de diseño, frases de Bro & Bun, motor de estimación, perfil, migración v2→v3 e historial de objetivos.

```bash
npm test
```

**De navegador** (Playwright en Python, en `scripts/e2e/`):

```bash
pip install playwright && python -m playwright install chromium
npm run build
python scripts/e2e/flow.py      # flujo completo con verificaciones; termina con código 1 si algo falla
python scripts/e2e/profile.py   # primer uso, perfil, unidades, migración, respaldos con perfil y sin conexión
python scripts/e2e/screens.py   # capturas en móvil y escritorio con datos demo
python scripts/brand/icons.py   # regenera los íconos de la PWA desde el logo
```

`flow.py` revisa decimales, importaciones dañadas, «Deshacer», datos demo, desbordes a 390 px, persistencia, reparación y la pantalla de recuperación. Las capturas se guardan en la carpeta temporal del sistema (cámbialo con la variable `OUT`).

## Módulos

Resumen · Nutrición · Suplementos · Planificador · Análisis · Perfil. Cómo se estiman los objetivos (fórmulas, fuentes y límites): [`docs/fase-2b.md`](./docs/fase-2b.md). La documentación técnica para seguir desarrollando está en [`CLAUDE.md`](./CLAUDE.md).

## Stack

React 18 · TypeScript · Vite 5 · Tailwind CSS 3 (tokens en `src/design/tokens.css`) · Bricolage Grotesque y Geist · componentes estilo shadcn/ui sobre Radix · Lucide · Recharts · Framer Motion · Zustand con persistencia en IndexedDB · vite-plugin-pwa.

## Aviso

Los valores nutrimentales son aproximados (tablas de referencia y recetas típicas). Arroz, pasta, frijol y papa tienen versión «con sal» y «sin sal» con el sodio de USDA FoodData Central (SR Legacy). La app no da recomendaciones médicas ni dosis: los objetivos y las dosis los captura el usuario.
