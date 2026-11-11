/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["'Space Grotesk'", "Inter", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        ink: { 950: "#04050d", 900: "#070a18", 850: "#0a0e20", 800: "#0e1329", 700: "#161c38" },
        allow: "#10b981",
        otp: "#f59e0b",
        block: "#ef4444",
      },
      boxShadow: {
        glow: "0 0 40px -10px rgba(99,102,241,.55)",
        "glow-cyan": "0 0 40px -10px rgba(34,211,238,.5)",
        "glow-red": "0 0 40px -8px rgba(239,68,68,.6)",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        gradient: { "0%,100%": { backgroundPosition: "0% 50%" }, "50%": { backgroundPosition: "100% 50%" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-12px)" } },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
        gradient: "gradient 12s ease infinite",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
