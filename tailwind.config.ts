import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "rgb(var(--c-cream) / <alpha-value>)",
        paper: "#FFFDF7",
        berry: { DEFAULT: "rgb(var(--c-berry) / <alpha-value>)", dark: "rgb(var(--c-berry-dark) / <alpha-value>)" },
        pine: { DEFAULT: "rgb(var(--c-pine) / <alpha-value>)", dark: "rgb(var(--c-pine-dark) / <alpha-value>)" },
        gold: { DEFAULT: "rgb(var(--c-gold) / <alpha-value>)", dark: "rgb(var(--c-gold-dark) / <alpha-value>)" },
        ink: "rgb(var(--c-ink) / <alpha-value>)",
      },
      fontFamily: {
        heading: ["var(--font-fredoka)", "system-ui", "sans-serif"],
        body: ["var(--font-nunito)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
