import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FFF8EC",
        paper: "#FFFDF7",
        berry: { DEFAULT: "#B3121F", dark: "#8E0E19" },
        pine: { DEFAULT: "#165B33", dark: "#0F4426" },
        gold: { DEFAULT: "#E0A526", dark: "#9A6B00" },
        ink: "#2B1A14",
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
