# Bitácora — seguimiento nutricional

App web instalable (PWA) para registrar comidas con macros y micronutrientes, agua, peso y suplementos. Incluye planificador de menús y un módulo de análisis tipo dashboard. Está en español (es-MX), usa sistema métrico y pesos mexicanos.

**Los datos viven en el dispositivo.** No hay cuentas ni servidores: todo se guarda en IndexedDB y se puede exportar a CSV o respaldar en JSON.

## Requisitos

- Node.js 20 o superior (se desarrolló con Node 22).
- npm 10 o superior.

## Ejecutar en local

```bash
npm ci            # instala dependencias exactas del package-lock.json
npm run dev       # servidor de desarrollo en http://localhost:5173
```

Abre la URL en el navegador. La primera vez aparece una bienvenida: puedes capturar tus objetivos, cargar datos de demostración (12 semanas, marcados como demo y borrables) o empezar en blanco.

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

## Pruebas de navegador

Hay dos scripts de Playwright (Python) en `scripts/e2e/`:

```bash
pip install playwright && python -m playwright install chromium
npm run build
python scripts/e2e/flow.py      # flujo completo desde cero: objetivos, suplemento, comida, agua, peso, plan, CSV y persistencia
python scripts/e2e/screens.py   # capturas en móvil y escritorio con datos demo
```

Las capturas se guardan en `/tmp/bitacora-e2e-*` (cámbialo con la variable `OUT`).

## Módulos

Resumen · Nutrición · Suplementos · Planificador · Análisis · Perfil. La documentación técnica para seguir desarrollando está en [`CLAUDE.md`](./CLAUDE.md).

## Stack

React 18 · TypeScript · Vite 5 · Tailwind CSS 3 · componentes estilo shadcn/ui sobre Radix · Lucide · Recharts · Framer Motion · Zustand con persistencia en IndexedDB · vite-plugin-pwa.

## Aviso

Los valores nutrimentales son aproximados (tablas de referencia y recetas típicas). La app no da recomendaciones médicas ni dosis: los objetivos y las dosis los captura el usuario.
