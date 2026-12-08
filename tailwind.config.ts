import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: "#1E6BFF",
        accent: "#C6F432",
        ink: "#0B1F3A",
        energy: "#FF6B2C",
        success: "#2ED8A3",
        warning: "#FFB020",
        danger: "#FF4D4F",
        cloud: "#F5F7FA",
        mist: "#E6EAF0",
        slate: "#5B6B7F",
      },
      fontFamily: {
        display: ["var(--font-fredoka)", "Quicksand", "sans-serif"],
        sans: ["var(--font-nunito)", "Varela Round", "sans-serif"],
      },
      borderRadius: {
        card: "24px",
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgba(11, 31, 58, 0.14)",
        lift: "0 20px 50px -16px rgba(11, 31, 58, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
