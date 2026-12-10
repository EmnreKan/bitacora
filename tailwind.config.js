/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ['"Geist Variable"', "ui-sans-serif", "system-ui", "sans-serif"] },
      colors: {
        bg: v("bg"), surface: v("surface"), raised: v("raised"), line: v("line"),
        ink: v("ink"), muted: v("muted"), faint: v("faint"),
        brand: v("brand"), "brand-ink": v("brand-ink"),
        protein: v("protein"), fat: v("fat"), carbs: v("carbs"), fiber: v("fiber"),
        water: v("water"), micro: v("micro"),
        warn: v("warn"), danger: v("danger")
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
      boxShadow: { card: "0 1px 0 0 rgb(255 255 255 / 0.03) inset, 0 8px 24px -12px rgb(0 0 0 / 0.5)" }
    }
  },
  plugins: []
};
