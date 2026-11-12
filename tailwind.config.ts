import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        doshi: {
          50: "#f6f1ff", 100: "#ece2ff", 200: "#d9c6ff", 300: "#bd9bff",
          400: "#a06bff", 500: "#8540f5", 600: "#7228e0", 700: "#5f1dbd",
          800: "#4d1a97", 900: "#3a1572", 950: "#240a4d",
        },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
