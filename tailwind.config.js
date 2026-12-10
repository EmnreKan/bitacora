/** @type {import('tailwindcss').Config} */
// Los colores salen de src/design/tokens.css (canales RGB) para admitir opacidad: bg-primary/10.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const tokens = ["bg", "surface", "raised", "line", "ink", "muted", "faint", "primary", "on-primary", "primary-soft", "primary-ink",
  "secondary", "warm", "warm-ink", "accent", "protein", "fat", "carbs", "fiber", "water", "micro", "warn", "danger", "success", "hero", "hero-ink"];
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque Variable"', '"Geist Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: Object.fromEntries(tokens.map((t) => [t, v(t)])),
      borderRadius: { xl: "14px", "2xl": "20px", "3xl": "28px" },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow) / 0.06), 0 10px 28px -18px rgb(var(--shadow) / 0.35)",
        float: "0 12px 32px -12px rgb(var(--shadow) / 0.45)",
      },
      transitionTimingFunction: { out: "cubic-bezier(.2,.8,.2,1)", spring: "cubic-bezier(.34,1.56,.64,1)" },
    },
  },
  plugins: [],
};
